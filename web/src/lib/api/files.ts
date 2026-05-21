import { apiClient, unwrap } from './client';
import type { ApiResponse, ImagePrefix, PresignedUrlResponse } from './types';

export const filesApi = {
  getPresignedUrl: async (prefix: ImagePrefix, contentType: string) => {
    const response = await unwrap(
      apiClient.get<ApiResponse<PresignedUrlResponse>>('/files/presigned-url', {
        params: { prefix, contentType },
      }),
    );
    
    // S3 도메인을 CloudFront 도메인으로 치환
    const s3Domain = process.env.NEXT_PUBLIC_S3_DOMAIN;
    const cfDomain = process.env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN;
    
    if (response.fileUrl && s3Domain && cfDomain) {
      response.fileUrl = response.fileUrl.replace(s3Domain, cfDomain);
    }
    
    return response;
  },
};

// presigned URL은 외부 S3 도메인 — apiClient(withCredentials/interceptor)를 거치지 않도록 fetch 사용
export async function uploadToPresignedUrl(
  presignedUrl: string,
  file: File,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(presignedUrl, {
      method: 'PUT',
      body: file,
      headers: {
        'Content-Type': file.type,
      },
    });
  } catch {
    // fetch가 throw → 네트워크 단절 또는 CORS 차단
    throw new Error('네트워크 연결을 확인해 주세요.');
  }
  if (!res.ok) {
    if (res.status >= 500) {
      throw new Error('이미지 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해 주세요.');
    }
    // 4xx — presigned URL 만료(5분) 또는 시그니처 불일치
    throw new Error('이미지 업로드 권한이 만료되었어요. 다시 시도해 주세요.');
  }
}
