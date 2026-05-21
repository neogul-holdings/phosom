// Full-screen canvas layer: outside-tap clears the selection, the
// fitter scales the preset onto the available area, and the viewport
// adds pinch-zoom / pan when nothing is selected. A drawing board
// overlays the canvas while the draw tool is active. Extracted from
// EditorBody so the screen file's render reads as four sibling layers
// (canvas / top bar / bottom panel / overlays) rather than a single
// 100-line block.

import React, { Ref } from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CanvasViewport } from '@/components/editor/CanvasViewport';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { BOTTOM_PANEL_RESERVE, TOP_BAR_HEIGHT, Tool } from '@/components/editor/editorConstants';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import type { DrawToolState } from '@/components/editor/hooks/useDrawToolState';
import type { EditorSelection } from '@/components/editor/hooks/useEditorSelection';
import { Operation, Preset } from '@/lib/operations';

type Props = {
  preset: Preset;
  canvasRef: Ref<EditorCanvasHandle>;
  drawRef: Ref<DrawingBoardHandle>;
  selection: EditorSelection;
  tool: Tool;
  draw: DrawToolState;
  /** insets.top + 4, used to clear the floating top bar. */
  topInset: number;
  canvasShiftStyle: StyleProp<ViewStyle>;
  /** True when the current selection is a drawImage op (gates the
      crop affordance in the selection popover). */
  canCropSelected: boolean;
  onChangeOp: (id: string, patch: Partial<Operation>) => void;
  onChangeOpStart: () => void;
  onChangeOpEnd: () => void;
  onReorderSelectedUp: () => void;
  onReorderSelectedDown: () => void;
  onCropSelected: () => void;
  extractDir?: string;
};

export function EditorCanvasLayer({
  preset,
  canvasRef,
  drawRef,
  selection,
  tool,
  draw,
  topInset,
  canvasShiftStyle,
  canCropSelected,
  onChangeOp,
  onChangeOpStart,
  onChangeOpEnd,
  onReorderSelectedUp,
  onReorderSelectedDown,
  onCropSelected,
  extractDir,
}: Props) {
  const { selectedId, editingId, setSelectedId, enterTextEdit, exitTextEdit, deleteOpAndClear } =
    selection;
  // In draw mode, suppress selection chrome on the canvas. Otherwise
  // ResizeCorner / RotationHandle / SelectionPopover paint on top of
  // DrawingBoard and steal touches that start inside their hit areas,
  // which makes the gesture responder hand DrawingBoard a touch with
  // locationX/Y computed against the wrong target view (= drawing
  // jumps to ~0,0). Selection state itself is preserved so switching
  // back to another tool restores the chrome on the same op.
  const canvasSelectedId = tool === 'draw' ? null : selectedId;
  return (
    <Animated.View style={[{ flex: 1 }, canvasShiftStyle]}>
      <Pressable
        style={{
          flex: 1,
          paddingTop: topInset + TOP_BAR_HEIGHT,
          paddingHorizontal: 16,
          paddingBottom: BOTTOM_PANEL_RESERVE,
        }}
        onPress={() => {
          exitTextEdit();
          setSelectedId(null);
        }}>
        <CanvasFitter
          render={(w, h) => (
            <CanvasViewport singleFingerPan={selectedId == null && tool !== 'draw'}>
              <EditorCanvas
                ref={canvasRef}
                preset={preset}
                selectedId={canvasSelectedId}
                onSelect={(id) => {
                  if (editingId && id !== editingId) exitTextEdit();
                  setSelectedId(id);
                }}
                onChangeOp={onChangeOp}
                onChangeOpStart={onChangeOpStart}
                onChangeOpEnd={onChangeOpEnd}
                editingId={editingId}
                onEnterEdit={enterTextEdit}
                maxWidth={w}
                maxHeight={h}
                canCropSelected={canCropSelected}
                onReorderSelectedUp={onReorderSelectedUp}
                onReorderSelectedDown={onReorderSelectedDown}
                onCropSelected={onCropSelected}
                onDeleteSelected={() => selectedId && deleteOpAndClear(selectedId)}
                drawingOverlay={
                  tool === 'draw' ? (
                    <DrawingBoard
                      ref={drawRef}
                      color={draw.drawColor}
                      strokeWidth={draw.drawSize}
                      style={{ flex: 1 }}
                    />
                  ) : undefined
                }
                resolveCtx={{ extractDir }}
              />
            </CanvasViewport>
          )}
        />
      </Pressable>
    </Animated.View>
  );
}
