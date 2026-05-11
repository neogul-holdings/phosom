import { apiClient, unwrap } from './client';
import type {
  ApiResponse,
  AssetDetail,
  AssetResponse,
  AssetUpdateRequest,
  Page,
} from './types';

export type GetMyAssetsParams = {
  page?: number;
  size?: number;
};

export const assetsApi = {
  getMyAssets: (params: GetMyAssetsParams = {}) =>
    unwrap(
      apiClient.get<ApiResponse<Page<AssetResponse>>>('/users/me/assets', {
        params,
      }),
    ),

  getLikedAssets: (params: GetMyAssetsParams = {}) =>
    unwrap(
      apiClient.get<ApiResponse<Page<AssetResponse>>>(
        '/users/me/likes/assets',
        { params },
      ),
    ),

  // 본인 스티커만 조회 가능 (서버에서 ownership 검증).
  getById: (id: number | string) =>
    unwrap(apiClient.get<ApiResponse<AssetDetail>>(`/assets/${id}`)),

  update: (id: number, req: AssetUpdateRequest) =>
    unwrap(apiClient.patch<ApiResponse<AssetResponse>>(`/assets/${id}`, req)),

  remove: (id: number) =>
    unwrap(apiClient.delete<ApiResponse<null>>(`/assets/${id}`)),

  create: (req: {
    title: string;
    description?: string;
    imageUrl: string;
    isPublic: string;
    categoryIds?: number[];
  }) =>
    unwrap(apiClient.post<ApiResponse<AssetResponse>>('/assets', req)),

  like: (id: number) =>
    unwrap(apiClient.post<ApiResponse<null>>(`/assets/${id}/likes`)),

  unlike: (id: number) =>
    unwrap(apiClient.delete<ApiResponse<null>>(`/assets/${id}/likes`)),
};
