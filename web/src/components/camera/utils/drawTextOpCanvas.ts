export type DrawTextOpLike = {
  text?: string;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  weight?: string;
  align?: string;
  fontStyle?: string;
  stroke?: string;
  strokeWidth?: number;
  textBackgroundColor?: string;
  opacity?: number;
};

export function getDrawTextLinesByNewline(text: string): string[] {
  return (text ?? "").split("\n");
}

export function fillDrawTextOpMultiline(
  ctx: CanvasRenderingContext2D,
  op: DrawTextOpLike,
  scale: number,
  dw: number,
  dh: number,
): void {
  const raw = op.text ?? "";
  const fontSize = Number(op.fontSize || 16) * scale;
  const lineHeight = fontSize * 1.16;
  const fontFamily = op.fontFamily || "sans-serif";
  const weight = op.weight || "normal";

  const pad = Math.max(2, scale * 2);
  // 좁은 박스 + clip() 때문에 필체/장식 폰트의 첫·끝 글리프가 잘리며 "폰트가 안 먹는 것처럼" 보이는 현상 완화
  const clipPadX = Math.max(pad, fontSize * 0.35);
  const clipPadY = Math.max(pad, fontSize * 0.2);

  ctx.save();
  ctx.beginPath();
  ctx.rect(-dw / 2 - clipPadX, -dh / 2 - clipPadY, dw + clipPadX * 2, dh + clipPadY * 2);
  ctx.clip();

  const fontStyle = op.fontStyle || "normal";
  ctx.font = `${fontStyle} ${weight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = op.color || "#000000";
  ctx.globalAlpha = op.opacity ?? 1;

  const alignRaw = op.align || "center";
  const textAlign: CanvasTextAlign =
    alignRaw === "left" ? "left" : alignRaw === "right" ? "right" : "center";
  ctx.textAlign = textAlign;
  ctx.textBaseline = "top";

  const lines = getDrawTextLinesByNewline(raw);
  const totalH = lines.length * lineHeight;
  let y = -dh / 2 + Math.max(0, (dh - totalH) / 2);

  let x = 0;
  if (textAlign === "left") x = -dw / 2 + pad;
  else if (textAlign === "right") x = dw / 2 - pad;
  else x = 0;

  for (const line of lines) {
    if (op.textBackgroundColor) {
      const textMetrics = ctx.measureText(line);
      const bgWidth = textMetrics.width;
      let bgX = x;
      if (textAlign === "center") {
        bgX = x - bgWidth / 2;
      } else if (textAlign === "right") {
        bgX = x - bgWidth;
      }
      ctx.save();
      ctx.fillStyle = op.textBackgroundColor;
      ctx.fillRect(bgX, y, bgWidth, lineHeight);
      ctx.restore();
    }
    ctx.fillText(line, x, y);
    if (op.stroke && op.strokeWidth) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.strokeWidth;
      ctx.strokeText(line, x, y);
    }
    y += lineHeight;
  }
  ctx.restore();
}
