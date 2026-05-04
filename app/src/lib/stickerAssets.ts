import { Asset } from 'expo-asset';

export type StickerAsset = {
  id: string;
  /** Metro asset registry id returned by `require(...)`. */
  module: number;
};

// Files use the `.imgbundle` extension (registered in metro.config.js)
// so they ship as raw assets in the APK rather than as Android drawable
// resources. Drawable-bundled URIs are just resource names that
// expo-file-system can't read; raw assets get a real file:// path
// after Asset.downloadAsync.
export const STICKER_ASSETS: StickerAsset[] = [
  { id: 'heart',   module: require('@/assets/stickers/heart.imgbundle') },
  { id: 'star',    module: require('@/assets/stickers/star.imgbundle') },
  { id: 'sparkle', module: require('@/assets/stickers/sparkle.imgbundle') },
  { id: 'sun',     module: require('@/assets/stickers/sun.imgbundle') },
  { id: 'moon',    module: require('@/assets/stickers/moon.imgbundle') },
  { id: 'flower',  module: require('@/assets/stickers/flower.imgbundle') },
  { id: 'rainbow', module: require('@/assets/stickers/rainbow.imgbundle') },
  { id: 'fire',    module: require('@/assets/stickers/fire.imgbundle') },
  { id: 'ribbon',  module: require('@/assets/stickers/ribbon.imgbundle') },
  { id: 'diamond', module: require('@/assets/stickers/diamond.imgbundle') },
  { id: 'camera',  module: require('@/assets/stickers/camera.imgbundle') },
];

/** Materialize a bundled sticker module to a local file:// URI. */
export async function stickerUri(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  if (!asset.localUri) await asset.downloadAsync();
  if (!asset.localUri) throw new Error('sticker asset has no localUri after download');
  return asset.localUri;
}
