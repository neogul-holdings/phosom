// 탐색 프레임 그리드. mypage 4탭과 동일한 GridSubViewProps<Frame>
// 시그니처로 호출되고, 가변 높이 마쏘너리 분배는 MediaGrid의 layout
// 옵션에 위임한다 — 호출처(explore.tsx)는 카드 변환 로직을 알 필요가
// 없고 다른 그리드와 같은 모양으로 props를 전달한다.
//
// 도메인 차이(가변 높이·card variant·PhotoPlaceholder fallback)는 이
// 컴포넌트 내부에 가둔다. Frame 자체의 width/height에서 tall 여부를
// 결정하므로 FrameSummary 중간 모델이 필요 없다.

import React from 'react';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import type { Tone } from '@/constants/theme';
import type { Frame } from '@/online';

const TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

/** Frame id 기반 결정 — 같은 frame은 항상 같은 tone (placeholder 안정). */
function toneFor(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return TONES[Math.abs(hash) % TONES.length];
}

/** width/height ratio로 카드 라벨 결정 (placeholder 표시용). */
function layoutLabel(width: number, height: number): string {
  if (height === 0) return '프레임';
  const ratio = width / height;
  if (ratio > 1.3) return '가로';
  if (ratio < 0.77) return '세로';
  return '정방형';
}

function slotHeightOf(frame: Frame): number {
  return frame.height > frame.width ? 280 : 170;
}

export function ExploreFramesGrid({
  items,
  onOpen,
  onLongPress,
  trailing,
  initialLoading,
  loadingMore,
}: GridSubViewProps<Frame>) {
  return (
    <MediaGrid<Frame>
      items={items}
      empty={{ icon: 'layers', label: '아직 표시할 프레임이 없어요' }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      layout="masonry-2"
      heightOfMasonryItem={slotHeightOf}
      keyExtractor={(frame) => frame.id}
      renderItem={(frame) => {
        const h = slotHeightOf(frame);
        return (
          <MediaCard
            thumbnail={frame.thumbnailUrl}
            height={h}
            variant="card"
            label={{ title: frame.name, subtitle: frame.owner.name || undefined }}
            fallback={
              <PhotoPlaceholder
                w="100%"
                h={h}
                tone={toneFor(frame.id)}
                radius={0}
                label={layoutLabel(frame.width, frame.height)}
              />
            }
            onPress={() => onOpen(frame)}
            onLongPress={onLongPress ? () => onLongPress(frame) : undefined}
          />
        );
      }}
      trailing={trailing}
    />
  );
}
