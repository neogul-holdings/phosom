// 마이페이지 내 프레임 탭. 서버 frames + 로컬 preset 두 소스를 한 그리드에
// 섞어서 표시한다 (로그인 + import한 .frame.preset 시나리오). 6 그리드
// 통일에서 MediaCard + MediaGrid로 마이그레이션 — 로컬 frames는
// MediaGrid의 `trailing` 슬롯으로 전달해 서버 카드 뒤에 이어 붙는다.

import React from 'react';
import { StyleSheet } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { Frame } from '@/online';

type LocalFrame = { presetId: string; name: string; thumbnailUri?: string };

type Props = {
  myFrames: Frame[] | null;
  localFrames: LocalFrame[];
  onOpenServer: (frame: Frame) => void;
  onOpenLocal: (frame: LocalFrame) => void;
  onLongPressServer: (frame: Frame) => void;
  onLongPressLocal: (frame: LocalFrame) => void;
};

// Renders server-hosted uploads first (signed-in users), followed by any
// presets stored on-device (imports, drafts). Both lists coexist so an
// imported .frame.preset shows up immediately even when the user is also
// signed in and has server frames.
export function FramesTab({
  myFrames,
  localFrames,
  onOpenServer,
  onOpenLocal,
  onLongPressServer,
  onLongPressLocal,
}: Props) {
  const serverItems = myFrames ?? [];
  const localCards = localFrames.map((frame) => (
    <MediaCard
      key={`local:${frame.presetId}`}
      style={styles.slot}
      thumbnailUri={frame.thumbnailUri}
      aspectRatio={3 / 4}
      variant="overlay"
      label={{ title: frame.name }}
      onPress={() => onOpenLocal(frame)}
      onLongPress={() => onLongPressLocal(frame)}
    />
  ));
  return (
    <MediaGrid
      items={serverItems}
      empty={{ icon: 'layers', label: '아직 만든 프레임이 없어요' }}
      keyExtractor={(frame) => `server:${frame.id}`}
      renderItem={(frame) => (
        <MediaCard
          style={styles.slot}
          thumbnailUri={frame.thumbnailUrl}
          aspectRatio={3 / 4}
          variant="overlay"
          label={{ title: frame.name }}
          onPress={() => onOpenServer(frame)}
          onLongPress={() => onLongPressServer(frame)}
        />
      )}
      trailing={localCards}
    />
  );
}

const styles = StyleSheet.create({
  slot: { width: '31%' },
});
