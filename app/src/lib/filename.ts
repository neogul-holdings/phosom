// Strip characters that aren't safe in cross-platform filenames while
// keeping unicode letters and digits intact (Korean names round-trip).
export function sanitizeFilename(name: string, fallback = 'file'): string {
  const cleaned = name.replace(/[^\p{L}\p{N} _-]+/gu, '_').trim();
  return cleaned || fallback;
}
