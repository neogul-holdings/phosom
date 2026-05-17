// 탐색 카드 컴포넌트(EditorPickCard / ExploreFramesGrid) 공용 view-model
// 유틸. Frame은 백엔드 도메인 객체라 placeholder용 tone / layout 라벨이
// 없어, id·width·height에서 결정적으로 파생한다. 두 컴포넌트가 같은
// 함수를 호출해 같은 frame이 같은 시각 표현을 유지하게 한다.

import type { Tone } from '@/constants/theme';
import type { Frame } from '@/online';

const TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

/** Frame id 기반 결정 — 같은 frame은 항상 같은 tone (placeholder 안정). */
export function toneForFrame(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return TONES[Math.abs(hash) % TONES.length];
}

/** width/height ratio로 카드 라벨 결정 (placeholder 표시용). */
export function layoutLabelForFrame(width: number, height: number): string {
  if (height === 0) return '프레임';
  const ratio = width / height;
  if (ratio > 1.3) return '가로';
  if (ratio < 0.77) return '세로';
  return '정방형';
}

/** 탐색 프레임 마쏘너리에서 사용하는 슬롯 높이. 세로 프레임은 더 큰 슬롯. */
export function frameSlotHeight(frame: Pick<Frame, 'width' | 'height'>): number {
  return frame.height > frame.width ? 280 : 170;
}
