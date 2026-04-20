import { Image } from 'react-native';

export type StickerAsset = {
  id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  module: any;
};

export const STICKER_ASSETS: StickerAsset[] = [
  { id: 'heart',   module: require('@/assets/stickers/heart.png') },
  { id: 'star',    module: require('@/assets/stickers/star.png') },
  { id: 'sparkle', module: require('@/assets/stickers/sparkle.png') },
  { id: 'sun',     module: require('@/assets/stickers/sun.png') },
  { id: 'moon',    module: require('@/assets/stickers/moon.png') },
  { id: 'flower',  module: require('@/assets/stickers/flower.png') },
  { id: 'rainbow', module: require('@/assets/stickers/rainbow.png') },
  { id: 'fire',    module: require('@/assets/stickers/fire.png') },
  { id: 'ribbon',  module: require('@/assets/stickers/ribbon.png') },
  { id: 'diamond', module: require('@/assets/stickers/diamond.png') },
  { id: 'camera',  module: require('@/assets/stickers/camera.png') },
];

/** Resolves a bundled sticker module to a string URI synchronously. */
export function stickerUri(module: any): string {
  return Image.resolveAssetSource(module).uri;
}
