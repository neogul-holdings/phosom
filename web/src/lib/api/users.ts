import { apiClient, unwrap } from './client';
import type {
  ApiResponse,
  NicknameAvailabilityResponse,
  UpdateProfileRequest,
  User,
} from './types';

export const usersApi = {
  getMe: () => unwrap(apiClient.get<ApiResponse<User>>('/users/me')),

  updateMe: (req: UpdateProfileRequest) =>
    unwrap(apiClient.patch<ApiResponse<User>>('/users/me', req)),

  checkNickname: (nickname: string) =>
    unwrap(
      apiClient.get<ApiResponse<NicknameAvailabilityResponse>>(
        '/users/check-nickname',
        { params: { nickname } },
      ),
    ),

  withdraw: () => unwrap(apiClient.delete<ApiResponse<null>>('/users/me')),
};
