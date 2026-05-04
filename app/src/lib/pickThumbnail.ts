// Shared gallery picker for thumbnail selection. Used by frame-register
// and frame-detail to pick a square thumbnail image with consistent
// permission handling and crop options.

import * as ImagePicker from 'expo-image-picker';

/** Pick a square thumbnail from the photo library, or null if cancelled. */
export async function pickThumbnailFromGallery(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (res.canceled || !res.assets?.length) return null;
  return res.assets[0].uri;
}
