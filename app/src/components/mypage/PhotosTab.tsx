// 마이페이지 사진 탭. 6 그리드 통일의 첫 마이그레이션 — GridTile 인라인
// 매핑을 MediaCard + MediaGrid로 교체했다. 시각 결과(3/4 비율, 라벨
// 하단 오버레이, 우상단 CloudBadge)는 이전과 동일.
//
// 시그니처는 그대로 유지 (호출처 mypage.tsx 변경 0): photos 배열 +
// onPress 콜백만 받는다. 추후 PR-7~PR-9에서 mypage 화면 골격이 통일될
// 때 prop 시그니처도 GridSubViewProps<T> 패턴으로 맞춰질 예정.

import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import { ThemeA } from '@/constants/theme';
import { resolvePhotoUri, type CapturedPhotoRecord } from '@/lib/capturedPhotos';

type Props = {
  photos: CapturedPhotoRecord[];
  onPress: (photo: CapturedPhotoRecord) => void;
};

function CloudBadge() {
  return (
    <View style={styles.cloudBadge} accessibilityLabel="클라우드에 백업됨">
      <Icon name="cloud" size={12} color="#fff" />
    </View>
  );
}

export function PhotosTab({ photos, onPress }: Props) {
  return (
    <MediaGrid
      items={photos}
      empty={{ icon: 'camera', label: '아직 촬영한 사진이 없어요' }}
      keyExtractor={(photo) => photo.id}
      renderItem={(photo) => {
        const uri = resolvePhotoUri(photo);
        // presetName이 빈 문자열인 케이스를 위해 label 자체 omit
        // (이전 GridTile.showLabel=false 동작과 동일).
        const label = photo.presetName ? { title: photo.presetName } : undefined;
        return (
          <MediaCard
            style={styles.slot}
            thumbnailUri={uri ?? undefined}
            aspectRatio={3 / 4}
            variant="overlay"
            label={label}
            topRight={photo.serverId ? <CloudBadge /> : null}
            onPress={() => onPress(photo)}
          />
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  // mypage.tsx의 styles.grid가 flexDirection=row + flexWrap=wrap + gap=8을
  // 제공하므로 카드 슬롯은 너비만 결정한다. 31%는 GridTile에서 검증된 값.
  slot: { width: '31%' },
  cloudBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
});
