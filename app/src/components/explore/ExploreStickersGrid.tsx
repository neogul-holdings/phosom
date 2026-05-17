// 탐색 스티커 그리드. mypage 4탭과 동일한 GridSubViewProps<AssetItem>
// 시그니처로 호출되고, 1:1 round-robin 분배는 MediaGrid의 layout 옵션에
// 위임한다. 호출처(explore.tsx)는 다른 그리드와 같은 모양으로 props를
// 전달한다.
//
// 도메인 차이(투명 PNG contain fit·card variant)는 이 컴포넌트 내부에
// 가둔다. AssetItem 자체를 직접 사용하므로 FrameSummary 중간 모델이
// 필요 없다.

import React from 'react';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import type { Tone } from '@/constants/theme';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import type { AssetItem } from '@/online';

const TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

/** AssetItem id 기반 결정 — 같은 asset은 항상 같은 tone (placeholder 안정). */
function toneFor(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return TONES[Math.abs(hash) % TONES.length];
}

export function ExploreStickersGrid({
  items,
  onOpen,
  onLongPress,
  trailing,
  initialLoading,
  loadingMore,
}: GridSubViewProps<AssetItem>) {
  return (
    <MediaGrid<AssetItem>
      items={items}
      empty={{ icon: 'sticker', label: '아직 표시할 스티커가 없어요' }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      layout="roundRobin-2"
      keyExtractor={(asset) => asset.id}
      renderItem={(asset) => (
        <MediaCard
          thumbnail={asset.imageUrl}
          aspectRatio={1}
          contentFit="contain"
          variant="card"
          label={{ title: asset.title || '스티커', subtitle: asset.creator.nickname || undefined }}
          fallback={
            <PhotoPlaceholder
              w="100%"
              h={0}
              tone={toneFor(asset.id)}
              radius={0}
              label="스티커"
            />
          }
          onPress={() => onOpen(asset)}
          onLongPress={onLongPress ? () => onLongPress(asset) : undefined}
        />
      )}
      trailing={trailing}
    />
  );
}
