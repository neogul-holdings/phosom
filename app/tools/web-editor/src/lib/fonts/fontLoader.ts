// Browser-side counterpart of the RN font loader. Uses the FontFace API
// to fetch the .ttf/.otf bytes (browser HTTP cache handles persistence)
// and registers them with document.fonts so the same family name
// resolves both for DOM nodes (preview) and the canvas 2D export path.

import { useSyncExternalStore } from 'react';

import { FONT_CATALOG, getFontEntry, type FontEntry } from './catalog';

export type FontState = 'idle' | 'loading' | 'loaded' | 'error';

const states = new Map<string, FontState>();
const subscribers = new Set<() => void>();
const inflight = new Map<string, Promise<void>>();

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

export function useFontStates(): Record<string, FontState> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

async function loadOne(entry: FontEntry): Promise<void> {
  setState(entry.id, 'loading');
  const ff = new FontFace(entry.family, `url(${entry.url})`, {
    weight: String(entry.weight),
    display: 'swap',
  });
  await ff.load();
  document.fonts.add(ff);
  setState(entry.id, 'loaded');
}

/**
 * Ensure a catalog font is available to both the DOM and the canvas.
 * Concurrent calls share an in-flight promise; already-loaded fonts
 * resolve immediately.
 */
export async function ensureFont(id: string): Promise<void> {
  if (getFontState(id) === 'loaded') return;
  const existing = inflight.get(id);
  if (existing) return existing;

  const entry = getFontEntry(id);
  if (!entry) return;

  const promise = loadOne(entry)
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
 * the canvas exporter so drawText runs after document.fonts has each
 * typeface registered. */
export async function ensureFontsByFamily(
  families: Iterable<string>,
): Promise<void> {
  const ids: string[] = [];
  for (const fam of families) {
    const entry = FONT_CATALOG.find((f) => f.family === fam);
    if (entry) ids.push(entry.id);
  }
  await Promise.all(ids.map((id) => ensureFont(id).catch(() => {})));
}
