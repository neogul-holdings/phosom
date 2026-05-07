// Filesystem path helpers — single source of truth for joining a
// canonical identifier (preset id, draft id, captured-photo filename)
// with the directory it lives in. DB stores identifiers only; consumers
// import from here when they need a renderable file URI.

import { Paths } from 'expo-file-system';

export const PRESETS_DIR = Paths.document.uri + 'presets/';
export const DRAFTS_DIR = Paths.document.uri + 'drafts/';
export const CAPTURED_PHOTOS_DIR = Paths.document.uri + 'captured-photos/';

/** Absolute path of a canonical preset archive on disk. */
export function presetPathOf(presetId: string): string {
  return `${PRESETS_DIR}${presetId}.frame.preset`;
}

/** Absolute path of a draft archive on disk. */
export function draftPathOf(draftId: string): string {
  return `${DRAFTS_DIR}${draftId}.frame.preset`;
}

/** Absolute file URI for a captured-photo image. */
export function capturedPhotoUri(filename: string): string {
  return `${CAPTURED_PHOTOS_DIR}${filename}`;
}
