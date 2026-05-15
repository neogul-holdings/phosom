import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { EditorBottomLayer } from '@/components/editor/EditorBottomLayer';
import { EditorCanvasLayer } from '@/components/editor/EditorCanvasLayer';
import { EditorOverlays } from '@/components/editor/EditorOverlays';
import { FontPackProgressModal } from '@/components/editor/FontPackProgressModal';
import { Tool } from '@/components/editor/editorConstants';
import { EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { EditorTopBar } from '@/components/editor/EditorTopBar';
import { useDrawingCommit } from '@/components/editor/hooks/useDrawingCommit';
import { useDrawToolState } from '@/components/editor/hooks/useDrawToolState';
import { useEditorKeyboardShift } from '@/components/editor/hooks/useEditorKeyboardShift';
import { useEditorSave } from '@/components/editor/hooks/useEditorSave';
import { useEditorSelection } from '@/components/editor/hooks/useEditorSelection';
import { useStickerSync } from '@/components/editor/hooks/useStickerSync';
import { useFontPackPrompt } from '@/components/editor/hooks/useFontPackPrompt';
import { useImageCrop } from '@/components/editor/hooks/useImageCrop';
import { useMediaActions } from '@/components/editor/hooks/useMediaActions';
import { useOpMutations } from '@/components/editor/hooks/useOpMutations';
import { usePresetInitializer } from '@/components/editor/hooks/usePresetInitializer';
import { useStickerCreator } from '@/components/editor/hooks/useStickerCreator';
import { useTextToolState } from '@/components/editor/hooks/useTextToolState';
import { ThemeA } from '@/constants/theme';
import { saveDraft } from '@/lib/drafts';
import { CreateCanvasOp, Preset } from '@/lib/operations';
import { coercePresetType } from '@/lib/presetFactory';
import { usePresetHistory } from '@/lib/usePresetHistory';

/**
 * Outer screen — resolves the initial preset (bundled asset for polaroid/
 * multi, or synthesized via the factory for empty) before mounting the
 * editor body. Splitting this keeps the body's state machine simple: it
 * always starts from a concrete, canvas-first Preset.
 */
export default function EditorScreen() {
  const params = useLocalSearchParams<{
    type?: string;
    layout?: string;
    width?: string;
    height?: string;
    /** Open an existing canonical preset by id (lives under PRESETS_DIR). */
    presetId?: string;
    /** Resume an autosaved draft by its preset.meta.id. */
    draftId?: string;
  }>();
  const type = coercePresetType(params.type);
  const layout = params.layout ?? 'v';

  const { initial, extractDir, error } = usePresetInitializer({
    type,
    layout,
    presetId: params.presetId,
    draftId: params.draftId,
    width: params.width,
    height: params.height,
  });
  const fontDownload = useFontPackPrompt();

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg2, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: ThemeA.danger, marginBottom: 8 }}>프리셋을 불러오지 못했어요</Text>
        <Text style={{ color: ThemeA.ink2, fontSize: 12 }}>{error}</Text>
      </View>
    );
  }
  if (!initial) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg2, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={ThemeA.accent} />
      </View>
    );
  }
  return (
    <>
      <EditorBody initial={initial} extractDir={extractDir} presetId={params.presetId} />
      <FontPackProgressModal
        visible={fontDownload.visible}
        loaded={fontDownload.loaded}
        total={fontDownload.total}
      />
    </>
  );
}

function EditorBody({
  initial,
  extractDir,
  presetId,
}: {
  initial: Preset;
  extractDir?: string;
  presetId?: string;
}) {
  const insets = useSafeAreaInsets();
  // Autosave fires once per do (per usePresetHistory's onCommit
  // contract). Both new-frame and edit-mode sessions stage drafts so
  // a back-out without explicit save still leaves a recoverable
  // archive on disk. Edit-mode mirrors the canonical preset's id, so
  // the explicit save path (useEditorSave) deletes the draft after
  // packing the canonical archive — and listDrafts filters out
  // drafts whose id matches an existing canonical archive in case
  // the user X'd out before saving.
  const handleCommit = useCallback((next: Preset) => {
    saveDraft(next);
  }, []);
  const { preset, setPreset, beginSession, endSession, undo, redo, canUndo, canRedo } =
    usePresetHistory(initial, { onCommit: handleCommit });
  const [tool, setTool] = useState<Tool>('photo');
  const canvasRef = useRef<EditorCanvasHandle>(null);
  const drawRef = useRef<DrawingBoardHandle>(null);

  const canvasOp = preset.operations[0] as CreateCanvasOp;
  const { updateOp, deleteOp, addOp, reorderOp, setBg } = useOpMutations(setPreset);

  const selection = useEditorSelection({
    operations: preset.operations,
    beginSession,
    endSession,
    addOp,
    deleteOp,
  });
  const { selectedId, exitTextEdit, setSelectedId, enterTextEdit, addOpAndSelect } = selection;

  const { bottomPanelStyle, canvasShiftStyle } = useEditorKeyboardShift(selection.editingId);

  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;
  const selectedTextOp = selectedOp?.op === 'drawText' ? selectedOp : null;
  const text = useTextToolState({
    canvasOp,
    selectedTextOp,
    updateOp,
    setTool,
    addOp: addOpAndSelect,
    enterTextEdit,
  });
  const draw = useDrawToolState();

  const { addPhotoSlot, takePhoto, pickImage, addSticker } = useMediaActions({
    canvasOp,
    currentOps: preset.operations,
    addOp: addOpAndSelect,
  });

  const stickerCreator = useStickerCreator({ addSticker });
  const [stickerBrowserOpen, setStickerBrowserOpen] = useState(false);
  const stickerSyncTick = useStickerSync();

  const { openCropForSelection } = useImageCrop({ selectedOp, extractDir, updateOp });

  const commitDrawing = useDrawingCommit({
    drawRef,
    canvasRef,
    addOp: addOpAndSelect,
  });

  // Keep a ref pointing to the latest preset so useEditorSave reads
  // fresh state at call time. The auto-commit-on-save path mutates
  // preset state right before invoking save(); a closure-captured
  // preset would still hold the pre-commit version.
  const presetRef = useRef(preset);
  presetRef.current = preset;

  const save = useEditorSave({
    getPreset: useCallback(() => presetRef.current, []),
    presetId,
    canvasRef,
    clearSelection: () => setSelectedId(null),
  });

  // Wrap save so a 저장 tap while still in draw mode with uncommitted
  // strokes flushes them onto the canvas first. Double rAF gives
  // React a chance to commit the addOp + re-render so presetRef.current
  // (and therefore useEditorSave's getPreset) sees the new draw op
  // before save reads it.
  const handleSave = useCallback(async () => {
    if (tool === 'draw' && drawRef.current?.hasStrokes()) {
      console.log('[phosom:editor] save → auto-commit pending drawing');
      await commitDrawing();
      await new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
    }
    await save();
  }, [tool, commitDrawing, save]);

  // The canvas fills the entire screen as a static background layer; the
  // top bar and bottom panel float above it. This keeps the canvas size
  // independent of the soft keyboard, which would otherwise squeeze the
  // canvas to nothing when the text input is focused.
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg2 }}>
      <EditorCanvasLayer
        preset={preset}
        canvasRef={canvasRef}
        drawRef={drawRef}
        selection={selection}
        tool={tool}
        draw={draw}
        topInset={insets.top + 4}
        canvasShiftStyle={canvasShiftStyle}
        canCropSelected={selectedOp?.op === 'drawImage'}
        onChangeOp={updateOp}
        onChangeOpStart={beginSession}
        onChangeOpEnd={endSession}
        onReorderSelectedUp={() => selectedId && reorderOp(selectedId, 'up')}
        onReorderSelectedDown={() => selectedId && reorderOp(selectedId, 'down')}
        onCropSelected={openCropForSelection}
        extractDir={extractDir}
      />

      <View style={{ position: 'absolute', top: insets.top + 4, left: 0, right: 0 }}>
        <EditorTopBar
          canUndo={canUndo}
          canRedo={canRedo}
          onClose={() => router.back()}
          onUndo={undo}
          onRedo={redo}
          onSave={handleSave}
        />
      </View>

      <EditorBottomLayer
        tool={tool}
        onSelectTool={async (t) => {
          exitTextEdit();
          // Leaving draw mode with strokes still on the overlay: auto-
          // commit so the user doesn't silently lose what they just
          // drew when they jump to (say) the sticker tab without
          // hitting the check button first.
          if (tool === 'draw' && t !== 'draw' && drawRef.current?.hasStrokes()) {
            console.log('[phosom:editor] tool switch → auto-commit pending drawing');
            await commitDrawing();
          }
          setTool(t);
        }}
        bottomInset={Math.max(insets.bottom, 10)}
        bottomPanelStyle={bottomPanelStyle}
        text={text}
        draw={draw}
        sticker={{
          onAddSticker: addSticker,
          onRequestNewSticker: stickerCreator.onRequestOpen,
          onOpenBrowser: () => setStickerBrowserOpen(true),
          onLongPressUserSticker: stickerCreator.onLongPressUserSticker,
          refreshKey: stickerCreator.refreshKey + stickerSyncTick,
        }}
        onAddPhoto={addPhotoSlot}
        onGallery={() => pickImage('image')}
        onCamera={takePhoto}
        onCommitDraw={commitDrawing}
        onClearDraw={() => drawRef.current?.clear()}
        onBg={setBg}
      />

      <EditorOverlays
        stickerCreator={stickerCreator}
        stickerBrowserOpen={stickerBrowserOpen}
        onCloseStickerBrowser={() => setStickerBrowserOpen(false)}
        onPickStickerFromBrowser={addSticker}
      />
    </View>
  );
}
