"use client";

/** 사진 하단 인-image 워터마크 (icon + 「포솜」 + 홈 QR). 캔버스 크기는 원본과 동일. */

import QRCode from "qrcode";

const ICON_SRC = "/icon.png";
const COLOR_PO = "#2C2C2A";
const COLOR_SOM = "#E8603C";
const FONT_FAMILY = "Jua, sans-serif";
/** QR 스캔 시 항상 이 주소로 이동 (로컬·스테이징 origin과 무관) */
export const HOME_QR_URL = "https://phosom.me/";

let iconLoadPromise: Promise<HTMLImageElement> | null = null;
let juaLoadPromise: Promise<void> | null = null;
/** 동일 해상도 재저장 시 QR 재생성 생략 */
const qrDataUrlCache = new Map<number, string>();

function loadIcon(): Promise<HTMLImageElement> {
  if (!iconLoadPromise) {
    iconLoadPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("icon load failed"));
      img.src = ICON_SRC;
    });
  }
  return iconLoadPromise;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image load failed"));
    img.src = url;
  });
}

function ensureJuaFont(sizePx: number): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) {
    return Promise.resolve();
  }
  if (!juaLoadPromise) {
    juaLoadPromise = document.fonts
      .load(`${sizePx}px ${FONT_FAMILY}`)
      .then(() => undefined)
      .catch(() => undefined);
  }
  return juaLoadPromise;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function resolveHomeQrUrl(): string {
  return HOME_QR_URL;
}

async function getHomeQrDataUrl(size: number): Promise<string> {
  const cached = qrDataUrlCache.get(size);
  if (cached) return cached;

  const dataUrl = await QRCode.toDataURL(resolveHomeQrUrl(), {
    width: size,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#2C2C2A",
      light: "#FFFFFF",
    },
  });
  qrDataUrlCache.set(size, dataUrl);
  return dataUrl;
}

/** 앱 로드 후 유휴 시 QR 비트맵을 미리 만들어 첫 저장 지연을 줄입니다. */
function warmupQrCache(): void {
  for (const size of [72, 92]) {
    void getHomeQrDataUrl(size).catch(() => {});
  }
}

if (typeof window !== "undefined") {
  const run = () => warmupQrCache();
  if ("requestIdleCallback" in window) {
    requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 1500);
  }
}

async function drawHomeQr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): Promise<void> {
  const dataUrl = await getHomeQrDataUrl(size);
  const qrImg = await loadImageFromUrl(dataUrl);
  ctx.drawImage(qrImg, x, y, size, size);
}

export type PhotoBrandingSource = HTMLCanvasElement | HTMLImageElement;

function sourceSize(source: PhotoBrandingSource): { w: number; h: number } {
  if (source instanceof HTMLImageElement) {
    return {
      w: source.naturalWidth || source.width,
      h: source.naturalHeight || source.height,
    };
  }
  return { w: source.width, h: source.height };
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  icon: HTMLImageElement,
  markSize: number,
  padX: number,
  padBottom: number,
): void {
  const gap = Math.round(markSize * 0.14);
  const iconX = padX;
  const iconY = h - padBottom - markSize;

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.filter = "blur(0.5px)";

  ctx.drawImage(icon, iconX, iconY, markSize, markSize);

  const textX = iconX + markSize + gap;
  const textY = h - padBottom;

  ctx.font = `${markSize}px ${FONT_FAMILY}`;
  ctx.textBaseline = "bottom";
  ctx.textAlign = "left";

  const poWidth = ctx.measureText("포").width;
  ctx.fillStyle = COLOR_PO;
  ctx.fillText("포", textX, textY);
  ctx.fillStyle = COLOR_SOM;
  ctx.fillText("솜", textX + poWidth, textY);

  ctx.restore();
}

/**
 * 원본과 동일 크기 캔버스에 사진을 그린 뒤 하단에 워터마크·QR을 오버레이합니다.
 */
export async function applyPhotoBranding(
  source: PhotoBrandingSource,
): Promise<HTMLCanvasElement> {
  const { w, h } = sourceSize(source);
  if (!w || !h) throw new Error("invalid source dimensions");

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");

  ctx.drawImage(source, 0, 0, w, h);

  const padX = clamp(Math.round(w * 0.042), 14, 40);
  const padBottom = clamp(Math.round(h * 0.028), 12, 32);
  const markSize = clamp(Math.round(w * 0.062), 52, 92);

  const [icon] = await Promise.all([loadIcon(), ensureJuaFont(markSize)]);
  drawWatermark(ctx, w, h, icon, markSize, padX, padBottom);

  const qrSize = markSize;
  const qrX = w - padX - qrSize;
  const qrY = h - padBottom - qrSize;

  try {
    await drawHomeQr(ctx, qrX, qrY, qrSize);
  } catch (err) {
    console.warn("[phosom] QR overlay skipped:", err);
  }

  return out;
}

/** 워터마크 실패 시 원본 blob으로 폴백할 때 사용 */
export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) throw new Error("toBlob failed");
  return blob;
}
