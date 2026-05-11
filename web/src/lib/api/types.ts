export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
};

export type ApiError = {
  success: false;
  code: string;
  message: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export const AUTH_ERROR_CODES = {
  INVALID_TOKEN: 'A003',
  INVALID_REFRESH_TOKEN: 'A004',
  EXPIRED_TOKEN: 'A005',
  LOGGED_OUT_TOKEN: 'A006',
  REFRESH_TOKEN_NOT_FOUND: 'A007',
} as const;

export type User = {
  id: number;
  email: string;
  nickname: string;
  imageUrl: string | null;
};

export type OAuthProvider = 'KAKAO';

export type LoginRequest =
    | { provider: OAuthProvider; code: string; accessToken?: never }
    | { provider: OAuthProvider; accessToken: string; code?: never };

export type LoginResponse = {
  accessToken: string;
  isNewUser: boolean;
  user: User;
};

export type ReissueResponse = {
  accessToken: string;
};

export type UpdateProfileRequest = {
  nickname?: string;
  imageUrl?: string;
};

export type NicknameAvailabilityResponse = {
  available: boolean;
  reason: string | null;
};

export type ImagePrefix = 'PROFILES' | 'FRAMES' | 'ASSETS' | 'PHOTOS';

export type PresignedUrlResponse = {
  presignedUrl: string;
  fileUrl: string;
};

export type Page<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  numberOfElements: number;
  empty: boolean;
};

export type FrameResponse = {
  id: number;
  creatorId: number;
  creatorNickname: string;
  title: string;
  imageUrl: string;
  isPublic: string;
  shareId: string;
  price: number | null;
  isLiked: boolean;
};

export type PhotoResponse = {
  id: number;
  imageUrl: string;
  frameId: number;
  frameTitle: string;
  createdAt: string;
};

export type AssetResponse = {
  id: number;
  fileUuid: string;
  creatorId: number;
  creatorNickname: string;
  title: string;
  imageUrl: string;
  isPublic: string;
  isLiked: boolean;
};

// 서버에서 PublicStatus enum.name() 으로 직렬화된다 (프레임/스티커 모두).
// 스티커는 LINK_ONLY 를 미지원 — 정책으로 막혀 있으니 UI 에서도 노출하지 않는다.
// 위의 FrameResponse/AssetResponse.isPublic 은 호환성 위해 string 으로 두고,
// 화면 단에서 비교/렌더링이 필요할 때 이 union 으로 좁혀서 사용한다.
export type PublicStatus = 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';

export type CreatorInfo = {
  id: number;
  nickname: string;
  profileImageUrl: string | null;
};

// 서버 FrameDetailResponse — categories 는 카테고리 이름 배열로만 내려온다(ID 없음).
// 편집 모달에서 칩 토글에 쓰려면 lib/constants/categories.ts 의 이름 → id 매핑이 필요하다.
export type FrameDetail = {
  id: number;
  shareId: string;
  title: string;
  description: string | null;
  imageUrl: string;
  recipeJson: string | null;
  price: number;
  isPublic: PublicStatus;
  createdAt: string;
  creator: CreatorInfo;
  categories: string[];
};

export type AssetDetailCategory = {
  id: number;
  name: string;
};

export type AssetDetail = {
  id: number;
  fileUuid: string;
  title: string;
  description: string | null;
  imageUrl: string;
  isPublic: PublicStatus;
  createdAt: string;
  creator: CreatorInfo;
  categories: AssetDetailCategory[];
};

export type FrameCreateRequest = {
  title: string;
  description?: string;
  imageUrl: string;
  recipeJson: string;
  price?: number;
  isPublic: PublicStatus;
  categoryIds?: number[];
};

export type FrameUpdateRequest = {
  title?: string;
  description?: string;
  imageUrl?: string;
  recipeJson?: string;
  price?: number;
  isPublic?: PublicStatus;
  categoryIds?: number[];
};

export type AssetUpdateRequest = {
  title?: string;
  description?: string;
  isPublic?: Exclude<PublicStatus, 'LINK_ONLY'>;
  categoryIds?: number[];
};
