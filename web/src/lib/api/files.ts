import { apiClient, unwrap } from './client';
import type { ApiResponse, ImagePrefix, PresignedUrlResponse } from './types';

export const filesApi = {
  getPresignedUrl: (prefix: ImagePrefix, contentType: string) =>
    unwrap(
      apiClient.get<ApiResponse<PresignedUrlResponse>>('/files/presigned-url', {
        params: { prefix, contentType },
      }),
    ),
};

// presigned URL은 외부 S3 도메인 — apiClient(withCredentials/interceptor)를 거치지 않도록 fetch 사용
export async function uploadToPresignedUrl(
  presignedUrl: string,
  file: File,
): Promise<void> {
  const res = await fetch(presignedUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  });
  if (!res.ok) {
    throw new Error(`이미지 업로드 실패 (${res.status})`);
  }
}
