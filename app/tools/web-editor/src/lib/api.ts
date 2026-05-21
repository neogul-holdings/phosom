// 백엔드(Phosom API) 통신 전용 fetch 래퍼.
//
// - 응답 envelope: { success: true, message, data } | { success: false, code, message }
//   → unwrap 시 data 만 반환, 실패면 ApiError throw.
// - Refresh Token 은 HttpOnly 쿠키이므로 credentials: 'include'.
// - Access Token 은 호출자가 인자로 전달 (AuthContext 가 보관).
//
// 401 자동 reissue 로직은 일단 도입하지 않음 — 웹 에디터는 짧은 세션에서 업로드 1회만
// 수행하면 되고, 토큰 만료(60분) 안에 끝나지 않으면 사용자가 다시 로그인하는 게 단순함.

import { env } from '../env';

export type ApiSuccess<T> = { success: true; message: string; data: T };
export type ApiFailure = { success: false; code: string; message: string };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export class ApiError extends Error {
  readonly code: string;
  constructor(failure: ApiFailure) {
    super(failure.message);
    this.name = 'ApiError';
    this.code = failure.code;
  }
}

// ── 백엔드 DTO 미러 ─────────────────────────────────────────────────────
// 서버 com.phosom.* DTO 와 1:1 대응. 변경 시 함께 갱신.

export type OAuthProvider = 'KAKAO';

export type LoginRequest =
  | { provider: OAuthProvider; accessToken: string; code?: never }
  | { provider: OAuthProvider; code: string; accessToken?: never };

export type UserProfile = {
  id: number;
  email: string;
  nickname: string;
  imageUrl: string | null;
};

export type LoginResponse = {
  accessToken: string;
  isNewUser: boolean;
  user: UserProfile;
};

export type ReissueResponse = {
  accessToken: string;
};

export type ImagePrefix = 'PROFILES' | 'FRAMES' | 'ASSETS' | 'PHOTOS';

export type PresignedUrlResponse = {
  presignedUrl: string;
  fileUrl: string;
};

export type PublicStatus = 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';

export type FrameCreateRequest = {
  title: string;
  description?: string;
  imageUrl: string;
  recipeJson: string;
  price?: number;
  isPublic: PublicStatus;
  categoryIds?: number[];
};

export type FrameCreateResponse = {
  id: number;
  shareId: string;
  title: string;
  isPublic: string;
  createdAt: string;
};

// ── 저수준 fetch 래퍼 ────────────────────────────────────────────────────

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  accessToken?: string;
  query?: Record<string, string | number | undefined>;
  json?: unknown;
};

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const url = new URL(
    path.replace(/^\//, ''),
    env.apiBaseUrl.endsWith('/') ? env.apiBaseUrl : env.apiBaseUrl + '/',
  );
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const headers: Record<string, string> = {};
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.accessToken) headers.Authorization = `Bearer ${opts.accessToken}`;

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
      credentials: 'include',
    });
  } catch {
    throw new Error('네트워크 연결을 확인해 주세요.');
  }

  // 응답이 비어 있는 경우 (예: 204) 안전하게 처리.
  const text = await res.text();
  if (!text) {
    if (!res.ok) throw new Error(`요청 실패 (HTTP ${res.status})`);
    return undefined as T;
  }

  let body: ApiResponse<T>;
  try {
    body = JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new Error(`응답을 해석할 수 없습니다 (HTTP ${res.status})`);
  }

  if (!body.success) throw new ApiError(body);
  return body.data;
}

// ── 도메인별 API ─────────────────────────────────────────────────────────

export const authApi = {
  login: (req: LoginRequest) =>
    request<LoginResponse>('/auth/login', { method: 'POST', json: req }),
  logout: (accessToken: string) =>
    request<null>('/auth/logout', { method: 'POST', accessToken }),
  /** Refresh Token 쿠키로 새 access token 발급. accessToken 헤더 불필요. */
  reissue: () => request<ReissueResponse>('/auth/reissue', { method: 'POST' }),
};

export const usersApi = {
  getMe: (accessToken: string) =>
    request<UserProfile>('/users/me', { accessToken }),
};

export const filesApi = {
  /**
   * presigned URL 발급.
   * fileUrl 의 호스트가 S3 라면 CloudFront 로 치환해 반환한다.
   */
  getPresignedUrl: async (
    accessToken: string,
    prefix: ImagePrefix,
    contentType: string,
  ): Promise<PresignedUrlResponse> => {
    const res = await request<PresignedUrlResponse>('/files/presigned-url', {
      accessToken,
      query: { prefix, contentType },
    });
    const { s3Domain, cloudfrontDomain } = env;
    if (s3Domain && cloudfrontDomain && res.fileUrl.includes(s3Domain)) {
      return { ...res, fileUrl: res.fileUrl.replace(s3Domain, cloudfrontDomain) };
    }
    return res;
  },
};

export const framesApi = {
  create: (accessToken: string, req: FrameCreateRequest) =>
    request<FrameCreateResponse>('/frames', {
      method: 'POST',
      accessToken,
      json: req,
    }),
};

// ── S3 직접 업로드 ───────────────────────────────────────────────────────
// presigned URL 은 외부 도메인이므로 apiClient 를 거치지 않고 단순 fetch.

export async function uploadToPresignedUrl(
  presignedUrl: string,
  blob: Blob,
  contentType: string,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(presignedUrl, {
      method: 'PUT',
      body: blob,
      headers: { 'Content-Type': contentType },
    });
  } catch {
    throw new Error('이미지 업로드 중 네트워크 오류가 발생했어요.');
  }
  if (!res.ok) {
    if (res.status >= 500) {
      throw new Error('이미지 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error('이미지 업로드 권한이 만료되었어요. 다시 시도해 주세요.');
  }
}
