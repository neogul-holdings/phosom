// Floating modal stack rendered on top of the editor canvas: sticker
// creator (crop → bg-remove flow), full-catalog browser, and the
// publish confirmation sheet that surfaces after a creator session ends
// with a candidate ready to upload.
//
// Pulled out of EditorBody so the screen file shows the orchestration
// shape — canvas / top bar / bottom panel / overlays — at a glance.

import React from 'react';

import type { StickerCreatorController } from '@/components/editor/hooks/useStickerCreator';
import { StickerBrowserSheet } from '@/components/editor/StickerBrowserSheet';
import { StickerCreatorModal } from '@/components/editor/StickerCreatorModal';
import { StickerPublishSheet } from '@/components/editor/StickerPublishSheet';

type Props = {
  stickerCreator: StickerCreatorController;
  stickerBrowserOpen: boolean;
  onCloseStickerBrowser: () => void;
  onPickStickerFromBrowser: (uri: string) => void;
};

export function EditorOverlays({
  stickerCreator,
  stickerBrowserOpen,
  onCloseStickerBrowser,
  onPickStickerFromBrowser,
}: Props) {
  return (
    <>
      <StickerCreatorModal
        visible={stickerCreator.open}
        onClose={stickerCreator.onClose}
        onComplete={stickerCreator.onComplete}
      />
      <StickerBrowserSheet
        visible={stickerBrowserOpen}
        onClose={onCloseStickerBrowser}
        onPicked={onPickStickerFromBrowser}
      />
      <StickerPublishSheet
        visible={!!stickerCreator.publishCandidate}
        previewUri={stickerCreator.publishCandidate?.fileUri ?? null}
        publishing={stickerCreator.publishing}
        onCancel={stickerCreator.onCancelPublish}
        onPublish={stickerCreator.onConfirmPublish}
      />
    </>
  );
}
