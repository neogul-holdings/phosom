import React from 'react';

import type { Frame } from '@/api/frames';
import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';

type LocalFrame = { presetPath: string; name: string; thumbnailUri?: string };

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
  const hasServer = !!myFrames && myFrames.length > 0;
  const hasLocal = localFrames.length > 0;
  if (!hasServer && !hasLocal) {
    return <EmptyState icon="layers" label="아직 만든 프레임이 없어요" />;
  }
  return (
    <>
      {hasServer &&
        myFrames!.map((frame) => (
          <GridTile
            key={`server:${frame.id}`}
            name={frame.name}
            thumbnailUri={frame.thumbnailUrl}
            onPress={() => onOpenServer(frame)}
            onLongPress={() => onLongPressServer(frame)}
          />
        ))}
      {hasLocal &&
        localFrames.map((frame) => (
          <GridTile
            key={`local:${frame.presetPath}`}
            name={frame.name}
            thumbnailUri={frame.thumbnailUri}
            onPress={() => onOpenLocal(frame)}
            onLongPress={() => onLongPressLocal(frame)}
          />
        ))}
    </>
  );
}
