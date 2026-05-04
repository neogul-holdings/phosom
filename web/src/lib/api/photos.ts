import { apiClient, unwrap } from './client';
import type { ApiResponse, Page, PhotoResponse } from './types';

export type GetMyPhotosParams = {
    page?: number;
    size?: number;
};

export type CreatePhotoRequest = {
    frameId: number;
    imageUrl: string;
};

export const photosApi = {
    getMyPhotos: (params: GetMyPhotosParams = {}) =>
        unwrap(
            apiClient.get<ApiResponse<Page<PhotoResponse>>>('/users/me/photos', {
                params,
            }),
        ),

    createPhoto: (req: CreatePhotoRequest) =>
        unwrap(apiClient.post<ApiResponse<PhotoResponse>>('/photos', req)),

    remove: (id: number) =>
        unwrap(apiClient.delete<ApiResponse<null>>(`/photos/${id}`)),
};