// Drawing-tool commit flow.
//
// When the user finishes a sketch and taps "완료", we capture the
// drawing surface as a PNG, crop it to the bounding box of actual
// strokes, then drop the result on the canvas as a drawImage op.
// Pulled out of editor.tsx so the screen body stays focused on
// orchestration.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useCallback } from 'react';
import { PixelRatio } from 'react-native';

import type { DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import type { EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { ingestAsset } from '@/lib/assets/AssetStore';
import { asFileUri } from '@/lib/fileUri';
import { type Operation, uid } from '@/lib/operations';

type Args = {
  drawRef: React.RefObject<DrawingBoardHandle | null>;
  canvasRef: React.RefObject<EditorCanvasHandle | null>;
  addOp: (op: Operation) => void;
};

export function useDrawingCommit({ drawRef, canvasRef, addOp }: Args) {
  return useCallback(async () => {
    const board = drawRef.current;
    if (!board?.hasStrokes()) return;
    const bbox = board.getBoundingBox();
    if (!bbox) return;

    const fullUri = await board.captureAsPng();
    board.clear();

    const pr = PixelRatio.get();
    const cropped = await ImageManipulator.manipulate(fullUri)
      .crop({
        originX: Math.round(bbox.x * pr),
        originY: Math.round(bbox.y * pr),
        width: Math.max(1, Math.round(bbox.width * pr)),
        height: Math.max(1, Math.round(bbox.height * pr)),
      })
      .renderAsync()
      .then((r) => r.saveAsync({ format: SaveFormat.PNG }));

    // Ingest the cropped PNG into the asset store so op.source carries
    // a canonical AssetSource ("assets/<hash>.png") from the moment it
    // enters editor state — never a transient file URI.
    const ingested = await ingestAsset(asFileUri(cropped.uri));
    const scale = canvasRef.current?.getScale() ?? 1;
    addOp({
      op: 'drawImage',
      id: uid('draw'),
      source: ingested.source,
      kind: 'drawing',
      x: bbox.x / scale,
      y: bbox.y / scale,
      width: bbox.width / scale,
      height: bbox.height / scale,
      rotation: 0,
    });
  }, [drawRef, canvasRef, addOp]);
}
