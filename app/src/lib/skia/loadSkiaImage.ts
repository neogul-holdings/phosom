// Decode an image URI into a Skia image. Handles file://, plain paths, and
// http(s):// — file reads stream raw bytes via expo-file-system, remote URLs
// fall back to fetch().arrayBuffer().
//
// Caller is expected to manage lifetime: every loaded image is a native
// resource that should be reused within a single composeFrame() invocation
// to avoid double-decoding the same source.

import { File } from 'expo-file-system';
import { Skia, type SkImage } from '@shopify/react-native-skia';

async function readBytes(uri: string): Promise<Uint8Array> {
  if (/^https?:/i.test(uri)) {
    const res = await fetch(uri);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${uri}`);
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }
  if (/^data:/i.test(uri)) {
    const comma = uri.indexOf(',');
    if (comma < 0) throw new Error('Malformed data URI');
    const meta = uri.slice(0, comma);
    const payload = uri.slice(comma + 1);
    if (meta.includes(';base64')) {
      const bin = globalThis.atob(payload);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new TextEncoder().encode(decodeURIComponent(payload));
  }
  // file:// or absolute path — expo-file-system File accepts both.
  return new File(uri).bytes();
}

export async function loadSkiaImage(uri: string): Promise<SkImage> {
  const bytes = await readBytes(uri);
  const data = Skia.Data.fromBytes(bytes);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error(`Failed to decode image at ${uri}`);
  return image;
}
