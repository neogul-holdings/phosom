// Editor scratch directory.
//
// The editor produces a steady trickle of transient image files: cropped
// versions of an op's source, drawing-board captures rendered to PNG,
// camera-shot mirroring outputs. These all sit in cacheDirectory until
// they're either ingested by the asset store on save or dropped on close.
//
// Each editor session opens a fresh subfolder; disposing the session
// removes the folder and everything in it. Calling disposeAllScratch()
// at app start sweeps anything left behind by a previous run.

import { Directory, File, Paths } from 'expo-file-system';

const SCRATCH_ROOT = Paths.cache.uri + 'scratch/';

function ensureRoot(): void {
  const dir = new Directory(SCRATCH_ROOT);
  if (!dir.exists) dir.create({ intermediates: true });
}

let counter = 0;

function newSessionId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}`;
}

export type EditorScratch = {
  readonly dir: string;
  /** Build a new file path inside the scratch dir for the given extension. */
  pathFor(ext: string): string;
  /** Wrap an existing scratch file as a File reference. */
  fileFor(name: string): File;
  /** Remove the entire scratch dir and all its contents. */
  dispose(): void;
};

export function openEditorScratch(): EditorScratch {
  ensureRoot();
  const sessionId = newSessionId();
  const sessionUri = `${SCRATCH_ROOT}${sessionId}/`;
  const dir = new Directory(sessionUri);
  if (!dir.exists) dir.create({ intermediates: true });
  let nameCounter = 0;
  return {
    dir: sessionUri,
    pathFor(ext: string): string {
      nameCounter += 1;
      const safe = ext.replace(/[^a-zA-Z0-9]/g, '');
      return `${sessionUri}${nameCounter}.${safe || 'bin'}`;
    },
    fileFor(name: string): File {
      return new File(sessionUri, name);
    },
    dispose(): void {
      try {
        if (dir.exists) dir.delete();
      } catch (err) {
        console.warn('EditorScratch.dispose failed', err);
      }
    },
  };
}

/** Wipe every scratch session — called once at app start. */
export function disposeAllScratch(): void {
  const root = new Directory(SCRATCH_ROOT);
  if (!root.exists) return;
  try {
    root.delete();
  } catch (err) {
    console.warn('disposeAllScratch failed', err);
  }
}

export { SCRATCH_ROOT };
