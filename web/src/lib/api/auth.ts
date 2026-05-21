import { apiClient, unwrap } from './client';
import type {
  ApiResponse,
  LoginRequest,
  LoginResponse,
  ReissueResponse,
} from './types';

export const authApi = {
  login: (req: LoginRequest) =>
    unwrap(apiClient.post<ApiResponse<LoginResponse>>('/auth/login', req)),

  reissue: () =>
    unwrap(apiClient.post<ApiResponse<ReissueResponse>>('/auth/reissue')),

  logout: () =>
    unwrap(apiClient.post<ApiResponse<null>>('/auth/logout')),
};
