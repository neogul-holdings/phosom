import axios, {
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { useAuthStore } from '@/store/auth';
import {
  AUTH_ERROR_CODES,
  type ApiError,
  type ApiResponse,
  type ReissueResponse,
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE_URL) {
  throw new Error(
    'NEXT_PUBLIC_API_BASE_URL is not set. Define it in web/.env.local',
  );
}

export class ApiClientError extends Error {
  readonly code: string;

  constructor(error: ApiError) {
    super(error.message);
    this.name = 'ApiClientError';
    this.code = error.code;
  }
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 10_000,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await apiClient.post<ApiResponse<ReissueResponse>>(
        '/auth/reissue',
      );
      if (!res.data.success) {
        throw new ApiClientError(res.data);
      }
      const newToken = res.data.data.accessToken;
      useAuthStore.getState().setAccessToken(newToken);
      return newToken;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const NO_RETRY_PATHS = ['/auth/reissue', '/auth/login'] as const;
const NO_REISSUE_CODES = new Set<string>([
  AUTH_ERROR_CODES.INVALID_TOKEN,
  AUTH_ERROR_CODES.INVALID_REFRESH_TOKEN,
  AUTH_ERROR_CODES.LOGGED_OUT_TOKEN,
  AUTH_ERROR_CODES.REFRESH_TOKEN_NOT_FOUND,
]);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const status = error.response?.status;
    const errorBody = error.response?.data;
    const code = errorBody?.code;
    const url = error.config?.url ?? '';

    const reject = () => {
      if (errorBody && errorBody.success === false) {
        return Promise.reject(new ApiClientError(errorBody));
      }
      return Promise.reject(error);
    };

    const isAuthEndpoint = NO_RETRY_PATHS.some((p) => url.includes(p));
    if (isAuthEndpoint) {
      if (url.includes('/auth/reissue') && status === 401) {
        useAuthStore.getState().clearAuth();
      }
      return reject();
    }

    if (status !== 401) return reject();

    if (code && NO_REISSUE_CODES.has(code)) {
      useAuthStore.getState().clearAuth();
      return reject();
    }

    if (code === AUTH_ERROR_CODES.EXPIRED_TOKEN) {
      const original = error.config as RetriableConfig | undefined;
      if (!original || original._retried) return reject();
      original._retried = true;
      try {
        await refreshAccessToken();
        return apiClient(original);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return reject();
  },
);

export async function unwrap<T>(
  p: Promise<AxiosResponse<ApiResponse<T>>>,
): Promise<T> {
  const res = await p;
  if (!res.data.success) {
    throw new ApiClientError(res.data);
  }
  return res.data.data;
}
