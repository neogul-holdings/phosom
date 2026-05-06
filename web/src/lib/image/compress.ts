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

const ASSET_SHORT_EDGE_LIMIT = 1024;

// 짧은 축이 한도를 초과할 때만 짧은 축을 한도에 맞추고, 긴 축은 비율을 유지하며 축소.
// browser-image-compression의 maxWidthOrHeight는 긴 축 기준이라 직접 구현.
export async function resizeAssetImageShortEdge(
  file: File,
  shortEdgeLimit: number = ASSET_SHORT_EDGE_LIMIT,
): Promise<File> {
  // EXIF 회전을 반영해서 비트맵 디코딩
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });

  const { width, height } = bitmap;
  const shortEdge = Math.min(width, height);

  if (shortEdge <= shortEdgeLimit) {
    bitmap.close();
    return file;
  }

  const scale = shortEdgeLimit / shortEdge;
  const targetWidth = Math.round(width * scale);
  const targetHeight = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('이미지 리사이즈에 필요한 캔버스 컨텍스트를 만들 수 없어요.');
  }
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const mimeType = file.type || 'image/png';
  const quality = mimeType === 'image/jpeg' || mimeType === 'image/webp' ? 0.92 : undefined;

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('이미지 인코딩에 실패했어요.'))),
      mimeType,
      quality,
    );
  });

  return new File([blob], file.name, { type: mimeType, lastModified: Date.now() });
}
