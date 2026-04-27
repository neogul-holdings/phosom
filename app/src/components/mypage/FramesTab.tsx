import React from 'react';

import type { Frame } from '@/api/frames';
import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';

type LocalFrame = { presetPath: string; name: string; thumbnailUri?: string };

type Props = {
  myFrames: Frame[] | null;
  localFrames: LocalFrame[];
  hasUser: boolean;
  onOpenServer: (frame: Frame) => void;
  onOpenLocal: (frame: LocalFrame) => void;
  onLongPressServer: (frame: Frame) => void;
};

export function FramesTab({
  myFrames,
  localFrames,
  hasUser,
  onOpenServer,
  onOpenLocal,
  onLongPressServer,
}: Props) {
  if (myFrames && myFrames.length > 0) {
    return (
      <>
        {myFrames.map((frame) => (
          <GridTile
            key={frame.id}
            name={frame.name}
            thumbnailUri={frame.thumbnailUrl}
            onPress={() => onOpenServer(frame)}
            onLongPress={() => onLongPressServer(frame)}
          />
        ))}
      </>
    );
  }
  if (!hasUser && localFrames.length > 0) {
    return (
      <>
        {localFrames.map((frame) => (
          <GridTile
            key={frame.presetPath}
            name={frame.name}
            thumbnailUri={frame.thumbnailUri}
            onPress={() => onOpenLocal(frame)}
          />
        ))}
      </>
    );
  }
  return <EmptyState icon="layers" label="아직 만든 프레임이 없어요" />;
}
