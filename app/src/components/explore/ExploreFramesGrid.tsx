// 탐색 프레임 그리드. mypage 4탭과 동일한 GridSubViewProps<Frame>
// 시그니처로 호출되고, 가변 높이 마쏘너리 분배는 MediaGrid의 layout
// 옵션에 위임한다 — 호출처(explore.tsx)는 카드 변환 로직을 알 필요가
// 없고 다른 그리드와 같은 모양으로 props를 전달한다.
//
// 도메인 차이(가변 높이·card variant·PhotoPlaceholder fallback)는 이
// 컴포넌트 내부에 가둔다. Frame.width/height에서 슬롯 높이를 결정하고
// tone/layout label은 frameCardViewModel utility에 분리.

import React from 'react';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import {
  frameSlotHeight,
  layoutLabelForFrame,
  toneForFrame,
} from '@/components/explore/frameCardViewModel';
import type { Frame } from '@/online';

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
      heightOfMasonryItem={frameSlotHeight}
      keyExtractor={(frame) => frame.id}
      renderItem={(frame) => {
        const h = frameSlotHeight(frame);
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
                tone={toneForFrame(frame.id)}
                radius={0}
                label={layoutLabelForFrame(frame.width, frame.height)}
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
