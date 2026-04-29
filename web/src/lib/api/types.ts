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