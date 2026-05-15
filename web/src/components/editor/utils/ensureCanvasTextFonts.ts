/**
 * CSS font-family 문자열에서 document.fonts.load에 쓸 첫 패밀리 이름만 뽑습니다.
 * (TextPanel의 extractPrimaryFont와 동일한 규칙)
 */
export function extractPrimaryFontFamily(fontFamily: string): string {
  const trimmed = fontFamily.trim();
  const quoted = trimmed.match(/^"([^"]+)"/);
  if (quoted) return quoted[1];
  return trimmed.split(",")[0].trim().replace(/^['"]|['"]$/g, "");
}

export type EnsureFontsArgs = {
  fontFamily: string;
  fontSize: number;
  fontWeight: string | number;
  fontStyle?: "normal" | "italic";
};

/**
 * 웹폰트가 아직 로드되지 않은 상태에서 캔버스가 그리면
 * 앞·뒤 글리프만 시스템 폰트로 남았다가, 선택(재렌더) 후에야 바뀌는 현상을 줄입니다.
 */
export async function ensureFontsLoadedForText({
  fontFamily,
  fontSize,
  fontWeight,
  fontStyle = "normal",
}: EnsureFontsArgs): Promise<void> {
  if (typeof document === "undefined" || !document.fonts?.load) return;

  const primary = extractPrimaryFontFamily(fontFamily);
  if (!primary || primary.toLowerCase() === "inherit") return;

  const w = fontWeight;
  const weightStr =
    w === "bold" || w === "700" || w === 700 ? "bold" : String(w ?? "normal");

  const descriptor = `${fontStyle} ${weightStr} ${fontSize}px "${primary}"`;

  try {
    await document.fonts.load(descriptor);
    if (weightStr !== "bold") {
      await document.fonts.load(`bold ${fontSize}px "${primary}"`);
    }
  } catch {
    // 로드 실패해도 텍스트 추가는 진행
  }

  try {
    await document.fonts.ready;
  } catch {
    // ignore
  }
}
