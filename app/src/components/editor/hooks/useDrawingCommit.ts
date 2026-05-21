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

    const pr = PixelRatio.get();
    const cropArgs = {
      originX: Math.round(bbox.x * pr),
      originY: Math.round(bbox.y * pr),
      width: Math.max(1, Math.round(bbox.width * pr)),
      height: Math.max(1, Math.round(bbox.height * pr)),
    };
    // crop이 PNG 범위를 벗어나는 시도였으면 여기서 throw. 이전엔 silent
    // fail로 addOp 호출 없이 board.clear()만 돼서 선이 사라졌다. clear는
    // crop 성공 직후로 미뤄서 실패 시 stroke가 보존되게 한다.
    let cropped: { uri: string };
    try {
      cropped = await ImageManipulator.manipulate(fullUri)
        .crop(cropArgs)
        .renderAsync()
        .then((r) => r.saveAsync({ format: SaveFormat.PNG }));
    } catch (err) {
      console.warn(
        `[phosom:editor] commit crop FAILED — stroke preserved. args=${JSON.stringify(cropArgs)} err=`,
        err,
      );
      return;
    }
    board.clear();

    // Ingest the cropped PNG into the asset store so op.source carries
    // a canonical AssetSource ("assets/<hash>.png") from the moment it
    // enters editor state — never a transient file URI.
    const ingested = await ingestAsset(asFileUri(cropped.uri));
    const scale = canvasRef.current?.getScale() ?? 1;
    console.log(
      `[phosom:editor] commit ok source=${ingested.source} bbox=(${bbox.x.toFixed(1)},${bbox.y.toFixed(1)} ${bbox.width.toFixed(1)}x${bbox.height.toFixed(1)}) scale=${scale.toFixed(3)}`,
    );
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
