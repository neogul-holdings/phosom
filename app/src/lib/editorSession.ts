import { Preset } from './operations';

type PendingSession = { preset: Preset; thumbnailUri: string };

let pending: PendingSession | null = null;

export const EditorSession = {
  set(s: PendingSession) { pending = s; },
  get(): PendingSession | null { return pending; },
  clear() { pending = null; },
};
