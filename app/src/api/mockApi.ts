// UI view-model types for frame cards. Real data now comes from
// src/api/frames.ts (server) and is mapped into these shapes by
// src/api/adapters.ts. The file name is historical — it used to host
// a mock-API layer; the mock seed data and MockAPI object are gone.

import { Tone } from '@/constants/theme';

export type Tag = string;

/**
 * Thumbnail may be either a bundled `require(...)` module id (number) or a
 * remote/local URI string. Backed by the same source as the RN <Image> prop.
 */
export type ThumbnailSource = number | { uri: string };

export type FrameSummary = {
  id: string;
  /** Server frame id or bundled preset id (see CONTENT_SOURCES in bundledPresets.ts). */
  presetId?: string;
  title: string;
  author: string;
  layout: string;
  tone: Tone;
  likes: number;
  saves?: number;
  tags: Tag[];
  tall?: boolean;
  thumbnail?: ThumbnailSource;
};

export type FrameDetail = FrameSummary & {
  description?: string;
};
