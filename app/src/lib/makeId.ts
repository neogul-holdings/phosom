let _hasCrypto: boolean | null = null;

function supportsUUID(): boolean {
  if (_hasCrypto !== null) return _hasCrypto;
  try {
    _hasCrypto =
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.randomUUID === 'function';
  } catch {
    _hasCrypto = false;
  }
  return _hasCrypto;
}

export function makeId(prefix: string): string {
  if (supportsUUID()) {
    const uuid = globalThis.crypto.randomUUID();
    return `${prefix}-${uuid}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
