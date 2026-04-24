// Captured photos storage: composited preset + photo renders saved after a
// camera session. Each photo is a file under documentDirectory/captured-photos/
// with a sibling JSON sidecar holding metadata.
//
// Layout:
//   captured-photos/<id>.jpg     composited image (produced by view-shot)
//   captured-photos/<id>.json    { id, presetId, presetName, createdAt }

import * as FileSystem from 'expo-file-system/legacy';

const DIR = FileSystem.documentDirectory + 'captured-photos/';

export type CapturedPhotoRecord = {
  id: string;
  presetId?: string;
  presetName?: string;
  createdAt: number;
  /** file:// URI to the image. */
  uri: string;
};

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
}

function makeId(): string {
  return `shot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function guessExt(sourceUri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(sourceUri);
  return m ? m[1].toLowerCase() : 'jpg';
}

export type SaveInput = {
  sourceUri: string;
  presetId?: string;
  presetName?: string;
};

/** Copy a captured composite into app storage and write metadata. */
export async function saveCapturedPhoto(input: SaveInput): Promise<CapturedPhotoRecord> {
  await ensureDir();
  const id = makeId();
  const ext = guessExt(input.sourceUri);
  const dest = `${DIR}${id}.${ext}`;
  await FileSystem.copyAsync({ from: input.sourceUri, to: dest });

  const record: CapturedPhotoRecord = {
    id,
    presetId: input.presetId,
    presetName: input.presetName,
    createdAt: Date.now(),
    uri: dest,
  };
  await FileSystem.writeAsStringAsync(`${DIR}${id}.json`, JSON.stringify(record));
  return record;
}

/** List saved captured photos, newest first. */
export async function listCapturedPhotos(): Promise<CapturedPhotoRecord[]> {
  await ensureDir();
  const entries = await FileSystem.readDirectoryAsync(DIR);
  const metas = entries.filter((f) => f.endsWith('.json'));

  const records = await Promise.all(
    metas.map(async (f) => {
      try {
        const raw = await FileSystem.readAsStringAsync(DIR + f);
        const parsed = JSON.parse(raw) as CapturedPhotoRecord;
        // Re-derive uri in case the sandbox path changed between app installs.
        const imageName = f.replace(/\.json$/, '');
        const ext = entries.find((e) => e.startsWith(imageName + '.') && !e.endsWith('.json'));
        if (ext) parsed.uri = DIR + ext;
        return parsed;
      } catch {
        return null;
      }
    }),
  );

  return records
    .filter((r): r is CapturedPhotoRecord => r !== null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteCapturedPhoto(id: string): Promise<void> {
  await ensureDir();
  const entries = await FileSystem.readDirectoryAsync(DIR);
  const targets = entries.filter((f) => f.startsWith(id + '.'));
  await Promise.all(
    targets.map((f) => FileSystem.deleteAsync(DIR + f, { idempotent: true })),
  );
}

export { DIR as CAPTURED_PHOTOS_DIR };
