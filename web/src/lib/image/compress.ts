import imageCompression from 'browser-image-compression';

const PROFILE_MAX_SIZE_MB = 0.5;
const PROFILE_MAX_DIMENSION = 512;

// 원본 포맷(PNG/JPEG/WebP)은 유지. EXIF 회전은 라이브러리가 자동 처리.
export async function compressProfileImage(file: File): Promise<File> {
  return imageCompression(file, {
    maxSizeMB: PROFILE_MAX_SIZE_MB,
    maxWidthOrHeight: PROFILE_MAX_DIMENSION,
    useWebWorker: true,
    fileType: file.type,
  });
}
