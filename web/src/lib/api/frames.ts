import { apiClient, unwrap } from './client';
import type { ApiResponse, FrameResponse, Page } from './types';

export type GetMyFramesParams = {
    page?: number;
    size?: number;
};

export const framesApi = {
    getMyFrames: (params: GetMyFramesParams = {}) =>
        unwrap(
            apiClient.get<ApiResponse<Page<FrameResponse>>>('/users/me/frames', {
                params,
            }),
        ),
};