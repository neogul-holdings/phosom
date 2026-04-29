import { apiClient, unwrap } from './client';
import type { ApiResponse, Page, PhotoResponse } from './types';

export type GetMyPhotosParams = {
    page?: number;
    size?: number;
};

export const photosApi = {
    getMyPhotos: (params: GetMyPhotosParams = {}) =>
        unwrap(
            apiClient.get<ApiResponse<Page<PhotoResponse>>>('/users/me/photos', {
                params,
            }),
        ),
};