import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { sanitizeFilename } from './filename';

export class SharingUnavailableError extends Error {
  constructor() {
    super('Sharing is not available on this device.');
    this.name = 'SharingUnavailableError';
  }
}

type Args = {
  presetPath: string;
  displayName: string;
};

// Copy the preset zip into the cache under a human-readable name and
// open the system share sheet on it. Throws SharingUnavailableError
// when the device cannot present a share sheet so callers can show a
// dedicated dialog instead of a generic failure.
export async function exportPresetFile({
  presetPath,
  displayName,
}: Args): Promise<void> {
  const safeName = sanitizeFilename(displayName, 'frame');
  const destFile = new File(Paths.cache, `${safeName}.frame.preset`);
  if (destFile.exists) destFile.delete();
  new File(presetPath).copy(destFile);

  if (!(await Sharing.isAvailableAsync())) {
    throw new SharingUnavailableError();
  }

  await Sharing.shareAsync(destFile.uri, {
    mimeType: 'application/octet-stream',
    dialogTitle: '프레임 내보내기',
    UTI: 'public.data',
  });
}
