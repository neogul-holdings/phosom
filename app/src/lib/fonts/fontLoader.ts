// Lazy Google Fonts loader. The first time a user picks a font in the
// editor, this downloads the .ttf/.otf to the documentDirectory cache,
// registers it with expo-font (for the RN preview) and Skia (for the
// composite save path), and then resolves. Subsequent calls fast-path
// because the cached file makes Font.loadAsync + Skia registration
// effectively no-ops.
//
// Subscribers can listen to per-id state changes (idle / loading /
// loaded / error) so the panel can render a spinner over the chip
// while the bytes are in flight.

import * as Font from 'expo-font';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { FONT_CATALOG, getFontEntry, type FontEntry } from './catalog';
import { registerSkiaTypeface } from './skiaFontProvider';

const FONTS_DIR = Paths.document.uri + 'fonts/';

export type FontState = 'idle' | 'loading' | 'loaded' | 'error';

const states = new Map<string, FontState>();
const subscribers = new Set<() => void>();
const inflight = new Map<string, Promise<void>>();

function ensureDir() {
  const dir = new Directory(FONTS_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

function localPathFor(entry: FontEntry): string {
  return `${FONTS_DIR}${entry.id}.${entry.ext}`;
}

function setState(id: string, s: FontState) {
  states.set(id, s);
  subscribers.forEach((fn) => fn());
}

export function getFontState(id: string): FontState {
  return states.get(id) ?? 'idle';
}

function subscribe(fn: () => void): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

/** Snapshot of the entire state map keyed by font id. Stable identity until
 * something actually changes, so useSyncExternalStore won't loop. */
let snapshot: Record<string, FontState> = {};
function rebuildSnapshot() {
  const next: Record<string, FontState> = {};
  for (const f of FONT_CATALOG) next[f.id] = states.get(f.id) ?? 'idle';
  snapshot = next;
}
rebuildSnapshot();
subscribers.add(rebuildSnapshot);

function getSnapshot(): Record<string, FontState> {
  return snapshot;
}

/**
 * React hook returning the current { [fontId]: FontState } map. Triggers
 * a re-render whenever any font's state changes.
 */
export function useFontStates(): Record<string, FontState> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

async function downloadAndRegister(entry: FontEntry): Promise<void> {
  ensureDir();
  const localPath = localPathFor(entry);
  const file = new File(localPath);

  if (!file.exists) {
    setState(entry.id, 'loading');
    const res = await fetch(entry.url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${entry.url}`);
    const buf = await res.arrayBuffer();
    file.create();
    file.write(new Uint8Array(buf));
  } else if (states.get(entry.id) !== 'loading') {
    // File on disk but not yet registered this session — show 'loading'
    // briefly so the panel doesn't flicker between idle and loaded.
    setState(entry.id, 'loading');
  }

  await Font.loadAsync({ [entry.family]: localPath });
  await registerSkiaTypeface(entry, file);

  setState(entry.id, 'loaded');
}

/**
 * Ensure a catalog font is downloaded, decoded and registered. Safe to
 * call repeatedly — concurrent calls share one in-flight promise, and
 * already-loaded fonts return immediately.
 */
export async function ensureFont(id: string): Promise<void> {
  if (getFontState(id) === 'loaded') return;
  const existing = inflight.get(id);
  if (existing) return existing;

  const entry = getFontEntry(id);
  if (!entry) return;

  const promise = downloadAndRegister(entry)
    .catch((err) => {
      console.warn('fontLoader: failed to load', id, err);
      setState(id, 'error');
      throw err;
    })
    .finally(() => {
      inflight.delete(id);
    });

  inflight.set(id, promise);
  return promise;
}

/** Pre-load every font referenced by an iterable of family names. Used by
 * composeFrame to make sure the Skia provider has typefaces for every
 * drawText op before rendering. */
export async function ensureFontsByFamily(families: Iterable<string>): Promise<void> {
  const ids: string[] = [];
  for (const fam of families) {
    const entry = FONT_CATALOG.find((f) => f.family === fam);
    if (entry) ids.push(entry.id);
  }
  await Promise.all(
    ids.map((id) =>
      ensureFont(id).catch((err) => {
        console.warn('[phosom:fonts] ensureFontsByFamily: ensureFont failed', id, err);
      }),
    ),
  );
}

/**
 * List catalog entries whose .ttf/.otf is not yet on disk. Used by the
 * editor's font-pack prompt to decide whether to ask the user to fetch
 * everything up front. Pure filesystem inspection — does not register
 * anything with expo-font or Skia.
 */
export function listMissingFontEntries(): FontEntry[] {
  ensureDir();
  return FONT_CATALOG.filter((e) => !new File(localPathFor(e)).exists);
}

/**
 * Download (and register) every catalog font, reporting incremental
 * progress as each entry finishes. Already-loaded fonts resolve
 * immediately, so calling this when most fonts are present is cheap.
 * Individual failures are swallowed — the progress count still
 * advances so the UI doesn't hang on a transient CDN error.
 */
export async function ensureAllFonts(
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  const entries = FONT_CATALOG;
  const total = entries.length;
  let loaded = 0;
  onProgress?.(loaded, total);
  await Promise.all(
    entries.map(async (entry) => {
      try {
        await ensureFont(entry.id);
      } catch {
        // ensureFont already logs; we just keep the counter moving.
      }
      loaded += 1;
      onProgress?.(loaded, total);
    }),
  );
}
