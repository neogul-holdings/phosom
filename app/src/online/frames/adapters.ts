// Bridge server DTOs → existing UI types (FrameSummary, FrameDetail).
//
// The mockApi types carry UI-only fields that the backend doesn't know
// about — tone for gradient placeholders, layout/tags for chips, etc.
// We derive them deterministically from the server payload so cards
// stay visually stable across re-renders and two clients see the same
// tone for the same frame.

import type { FrameDetail, FrameSummary } from '@/api/mockApi';
import type { Tone } from '@/constants/theme';

import type { Frame } from './types';

const TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

/** Stable, UI-only tone derived from the frame id. */
function toneFor(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return TONES[Math.abs(hash) % TONES.length];
}

/** Coarse layout label from the canvas aspect ratio — used as a UI hint
 * on summary-derived cards (e.g. explore grid). */
function layoutLabel(width: number, height: number): string {
  if (height === 0) return '프레임';
  const ratio = width / height;
  if (ratio > 1.3) return '가로';
  if (ratio < 0.77) return '세로';
  return '정방형';
}

export function toFrameSummary(f: Frame): FrameSummary {
  return {
    id: f.id,
    // presetId is what frame-detail.tsx uses to resolve a bundled preset,
    // but now we route by server id — keep the field populated so existing
    // navigation code keeps working.
    presetId: f.id,
    title: f.name,
    author: f.owner.name,
    layout: layoutLabel(f.width, f.height),
    tone: toneFor(f.id),
    likes: f.likeCount,
    saves: f.downloadCount,
    tags: [],
    tall: f.height > f.width,
    thumbnail: { uri: f.thumbnailUrl },
  };
}

export function toFrameDetail(f: Frame): FrameDetail {
  return {
    ...toFrameSummary(f),
    description: f.description ?? undefined,
  };
}
