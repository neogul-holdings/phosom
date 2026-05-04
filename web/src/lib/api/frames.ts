import { apiClient, unwrap } from './client';
import type {
  ApiResponse,
  FrameDetail,
  FrameResponse,
  FrameUpdateRequest,
  Page,
} from './types';

export type GetMyFramesParams = {
  page?: number;
  size?: number;
};

export type FrameCreateRequest = {
  title: string;
  description?: string;
  imageUrl?: string;
  recipeJson: string;
  price?: number;
  isPublic: 'PUBLIC' | 'PRIVATE';
  categoryIds?: number[];
};

export type FrameCreateResponse = {
  id: number;
  shareId: string;
  title: string;
  isPublic: string;
  createdAt: string;
};

export const framesApi = {
  create: (req: FrameCreateRequest) =>
    unwrap(apiClient.post<ApiResponse<FrameCreateResponse>>('/frames', req)),

  getMyFrames: (params: GetMyFramesParams = {}) =>
    unwrap(
      apiClient.get<ApiResponse<Page<FrameResponse>>>('/users/me/frames', {
        params,
      }),
    ),

  getLikedFrames: (params: GetMyFramesParams = {}) =>
    unwrap(
      apiClient.get<ApiResponse<Page<FrameResponse>>>(
        '/users/me/likes/frames',
        { params },
      ),
    ),

  // 상세는 shareId(UUID) 기반. 본인 프레임이면 PRIVATE 도 조회 가능.
  getByShareId: (shareId: string) =>
    unwrap(apiClient.get<ApiResponse<FrameDetail>>(`/frames/${shareId}`)),

  update: (id: number, req: FrameUpdateRequest) =>
    unwrap(apiClient.patch<ApiResponse<null>>(`/frames/${id}`, req)),

  remove: (id: number) =>
    unwrap(apiClient.delete<ApiResponse<null>>(`/frames/${id}`)),

  create: (req: {
    title: string;
    description?: string;
    imageUrl: string;
    recipeJson: string;
    isPublic: string;
    categoryIds: number[];
    price?: number;
  }) =>
    unwrap(apiClient.post<ApiResponse<any>>('/frames', req)),
  like: (id: number) =>
    unwrap(apiClient.post<ApiResponse<null>>(`/frames/${id}/likes`)),

  unlike: (id: number) =>
    unwrap(apiClient.delete<ApiResponse<null>>(`/frames/${id}/likes`)),
};
