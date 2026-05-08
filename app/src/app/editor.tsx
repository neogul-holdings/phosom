import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CanvasViewport } from '@/components/editor/CanvasViewport';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { FontPackProgressModal } from '@/components/editor/FontPackProgressModal';
import { StickerBrowserSheet } from '@/components/editor/StickerBrowserSheet';
import { StickerCreatorModal } from '@/components/editor/StickerCreatorModal';
import { StickerPublishSheet } from '@/components/editor/StickerPublishSheet';
import { TEXT_FONTS, Tool } from '@/components/editor/editorConstants';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { EditorTopBar } from '@/components/editor/EditorTopBar';
import { useDrawingCommit } from '@/components/editor/hooks/useDrawingCommit';
import { useDrawToolState } from '@/components/editor/hooks/useDrawToolState';
import { useEditorKeyboardShift } from '@/components/editor/hooks/useEditorKeyboardShift';
import { useEditorSave } from '@/components/editor/hooks/useEditorSave';
import { useMediaActions } from '@/components/editor/hooks/useMediaActions';
import { useOpMutations } from '@/components/editor/hooks/useOpMutations';
import { useStickerCreator } from '@/components/editor/hooks/useStickerCreator';
import { useTextToolState } from '@/components/editor/hooks/useTextToolState';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';
import { useToast } from '@/components/toast/ToastProvider';
import { ensureAllFonts, ensureFont, listMissingFontEntries } from '@/lib/fonts/fontLoader';
import { getFontPackDecision, setFontPackDecision } from '@/lib/fonts/fontPackConsent';
import { ThemeA } from '@/constants/theme';
import { resolveAssetSource } from '@/lib/assetResolve';
import { ingestAsset } from '@/lib/assets/AssetStore';
import { loadPresetById } from '@/lib/presetSource';
import { hasBundledPreset, loadBundledPreset } from '@/lib/bundledPresets';
import { alertActionFailed } from '@/lib/dialogs';
import { loadDraft, saveDraft } from '@/lib/drafts';
import { asFileUri } from '@/lib/fileUri';
import {
  CreateCanvasOp,
  DrawImageOp,
  Operation,
  Preset,
  uid,
} from '@/lib/operations';
import { buildStarterPreset } from '@/lib/presetFactory';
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
  const type = (params.type as any) ?? 'empty';
  const layout = params.layout ?? 'v';

  const [initial, setInitial] = useState<Preset | null>(null);
  const [extractDir, setExtractDir] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const dialog = useDialog();
  const toast = useToast();
  const [fontDownload, setFontDownload] = useState<{
    visible: boolean;
    loaded: number;
    total: number;
  }>({ visible: false, loaded: 0, total: 0 });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (params.draftId) {
          // Resume an autosaved draft. The preset.meta.id matches the
          // draftId so subsequent saveDraft calls overwrite the same
          // archive, letting the user pick up where they left off
          // without forking a new draft on every resume.
          const loaded = await loadDraft(params.draftId);
          if (!cancelled) {
            setInitial(loaded.preset);
            setExtractDir(loaded.extractDir);
          }
          return;
        }
        if (params.presetId) {
          // loadPresetById covers bundled / local / cached-server in
          // a single resolver — see lib/presetSource.ts for the
          // canonical resolution order.
          const loaded = await loadPresetById(params.presetId);
          if (!loaded) {
            if (!cancelled) {
              setError('프리셋을 찾을 수 없어요. 먼저 다운로드해주세요.');
            }
            return;
          }
          if (!cancelled) {
            setInitial(loaded.preset);
            setExtractDir(loaded.extractDir);
          }
          return;
        }
        if (hasBundledPreset(type, layout)) {
          const { preset, extractDir: bundledDir } = await loadBundledPreset(type, layout);
          if (!cancelled) {
            setInitial(preset);
            setExtractDir(bundledDir);
          }
          return;
        }
        const built = buildStarterPreset({
          type,
          layout,
          width: params.width ? Number(params.width) : undefined,
          height: params.height ? Number(params.height) : undefined,
        });
        if (!cancelled) {
          setInitial(built);
          setExtractDir(undefined);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'failed to load preset');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [type, layout, params.width, params.height, params.presetId, params.draftId]);

  // Offer the bulk font download once per device. Without it, the
  // catalog entries only fetch when the user picks a chip — and an
  // unloaded family causes the text op to render with no glyphs (the
  // 안 보이는 텍스트 bug). We ask early so the user can opt in before
  // they ever press 텍스트 추가.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const decision = await getFontPackDecision();
      if (cancelled || decision !== null) return;
      const missing = listMissingFontEntries();
      if (missing.length === 0) {
        // First-run state with bundled cache somehow already populated —
        // record completion silently and skip the prompt.
        await setFontPackDecision('completed');
        return;
      }
      const totalMb = (
        missing.reduce((sum, e) => sum + e.bytes, 0) / (1024 * 1024)
      ).toFixed(0);
      const ok = await dialog.confirm({
        title: '폰트 받기',
        message: `텍스트 작업에 쓰이는 한글 폰트 ${missing.length}종(약 ${totalMb}MB)을 받아둘까요? 받지 않은 폰트로 글자를 추가하면 화면에 보이지 않을 수 있어요.`,
        confirmText: '지금 받기',
        cancelText: '나중에',
      });
      if (cancelled) return;
      if (!ok) {
        await setFontPackDecision('declined');
        return;
      }
      setFontDownload({ visible: true, loaded: 0, total: missing.length });
      try {
        await ensureAllFonts((loaded, total) => {
          if (cancelled) return;
          setFontDownload({ visible: true, loaded, total });
        });
        if (cancelled) return;
        await setFontPackDecision('completed');
        toast.show({ kind: 'success', message: '폰트를 모두 받았어요.' });
      } catch (e) {
        if (cancelled) return;
        alertActionFailed('폰트 다운로드 실패', e);
      } finally {
        if (!cancelled) setFontDownload((s) => ({ ...s, visible: false }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

// Approximate height of the floating top bar used to inset the canvas
// area so it does not sit beneath it. The bar itself renders at its
// natural intrinsic size; the canvas just needs enough padding to clear
// it. The bottom panel reservation lives in useEditorKeyboardShift.
const TOP_BAR_HEIGHT = 62;
const BOTTOM_PANEL_RESERVE = 220;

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
  // contract). We only stage drafts for new frames — edits to an
  // existing on-disk preset (presetId) trust the explicit save flow
  // and would otherwise leak duplicate drafts that mirror published
  // frames.
  const handleCommit = useCallback(
    (next: Preset) => {
      if (presetId) return;
      saveDraft(next);
    },
    [presetId],
  );
  const { preset, setPreset, beginSession, endSession, undo, redo, canUndo, canRedo } =
    usePresetHistory(initial, { onCommit: handleCommit });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('photo');
  const canvasRef = useRef<EditorCanvasHandle>(null);
  const drawRef = useRef<DrawingBoardHandle>(null);

  const { bottomPanelStyle, canvasShiftStyle } = useEditorKeyboardShift(editingId);

  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;
  const canvasOp = preset.operations[0] as CreateCanvasOp;

  const { updateOp, deleteOp, addOp, reorderOp, setBg } = useOpMutations(setPreset);

  // Enter inline text-edit on the given drawText op. Pairs with
  // exitTextEdit; the open session collapses every keystroke and panel
  // tweak made during the edit into a single undo entry.
  const enterTextEdit = useCallback(
    (id: string) => {
      beginSession();
      setEditingId(id);
    },
    [beginSession],
  );

  // Exit the inline text-edit session and drop the op if the user left
  // it empty. Safe to call when no edit is active.
  const exitTextEdit = useCallback(() => {
    if (!editingId) return;
    const op = preset.operations.find((o) => o.id === editingId);
    if (op?.op === 'drawText' && !op.text.trim()) {
      deleteOp(editingId);
      if (selectedId === editingId) setSelectedId(null);
    }
    endSession();
    setEditingId(null);
  }, [editingId, preset.operations, deleteOp, selectedId, endSession]);

  const selectedTextOp = selectedOp?.op === 'drawText' ? selectedOp : null;
  const text = useTextToolState({ canvasOp, selectedTextOp, updateOp, setTool });
  const draw = useDrawToolState();

  const addOpAndSelect = (op: Operation) => {
    addOp(op);
    setSelectedId(op.id);
  };
  const deleteOpAndClear = (id: string) => {
    deleteOp(id);
    setSelectedId(null);
  };

  const { addPhotoSlot, takePhoto, pickImage, addSticker } = useMediaActions({
    canvasOp,
    currentOps: preset.operations,
    addOp: addOpAndSelect,
  });

  const stickerCreator = useStickerCreator({ addSticker });
  const [stickerBrowserOpen, setStickerBrowserOpen] = useState(false);

  // Pop the OS-level cropper for the currently selected drawImage op.
  // We use react-native-image-crop-picker's openCropper instead of the
  // old Reanimated CropModal because the custom crop math didn't line
  // up with the manipulator output on this SDK build.
  //
  // After cropping we also resize the bbox to the new image's aspect
  // ratio. DrawImage uses contentFit: 'fill' so a cropped tall slice
  // dropped into the original square bbox would visibly squish — keep
  // the bbox centred and shrink the off-axis side to match the new
  // aspect, fitting inside the previous footprint.
  const openCropForSelection = async () => {
    if (!selectedOp || selectedOp.op !== 'drawImage') return;
    const targetId = selectedOp.id;
    const opSource = (selectedOp as DrawImageOp).source;
    if (!opSource) return;
    // ImageCropPicker needs a file URI; resolve the AssetSource first.
    let cropperPath: string;
    try {
      cropperPath = resolveAssetSource(opSource, { extractDir });
    } catch {
      return;
    }
    const prevW = (selectedOp as DrawImageOp).width;
    const prevH = (selectedOp as DrawImageOp).height;
    const prevX = (selectedOp as DrawImageOp).x;
    const prevY = (selectedOp as DrawImageOp).y;
    try {
      const result = await ImageCropPicker.openCropper({
        path: cropperPath,
        mediaType: 'photo',
        freeStyleCropEnabled: true,
        compressImageQuality: 0.95,
        includeExif: false,
        cropperToolbarTitle: '자르기',
        cropperChooseText: '완료',
        cropperCancelText: '취소',
      });
      if (result?.path) {
        // Ingest the cropped output so op.source stays canonical.
        const ingested = await ingestAsset(asFileUri(result.path));
        const newAspect =
          result.width > 0 && result.height > 0 ? result.width / result.height : prevW / prevH;
        // Largest box with newAspect that fits inside the previous bbox.
        const prevAspect = prevW / prevH;
        let nextW: number;
        let nextH: number;
        if (newAspect > prevAspect) {
          nextW = prevW;
          nextH = prevW / newAspect;
        } else {
          nextH = prevH;
          nextW = prevH * newAspect;
        }
        const nextX = prevX + (prevW - nextW) / 2;
        const nextY = prevY + (prevH - nextH) / 2;
        updateOp(targetId, {
          source: ingested.source,
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
        } satisfies Partial<DrawImageOp>);
      }
    } catch (e) {
      if ((e as { code?: string } | null)?.code !== 'E_PICKER_CANCELLED') {
        alertActionFailed('자르기 실패', e);
      }
    }
  };

  // Add a new empty text op and immediately enter inline edit mode so the
  // user types directly on the canvas. The keyboard shows up via the
  // autoFocus on the inline TextInput.
  const addText = () => {
    const font = TEXT_FONTS.find((f) => f.id === text.textFontId) ?? TEXT_FONTS[0];
    // Make sure the catalog font for the current chip is on its way to
    // the cache; rendering will fall back to system glyphs until ready.
    ensureFont(font.id).catch(() => {});
    const id = uid('text');
    addOpAndSelect({
      op: 'drawText',
      id,
      text: '',
      fontSize: Math.round(canvasOp.width * text.textSizeMultiplier),
      color: text.textColor,
      strokeColor: text.textStrokeColor ?? undefined,
      fontFamily: font.family,
      weight: font.weight,
      align: 'center',
      x: canvasOp.width * 0.1,
      y: canvasOp.height * 0.45,
      width: canvasOp.width * 0.8,
      height: canvasOp.height * 0.1,
      rotation: 0,
    });
    enterTextEdit(id);
  };

  const commitDrawing = useDrawingCommit({
    drawRef,
    canvasRef,
    addOp: addOpAndSelect,
  });

  const save = useEditorSave({
    preset,
    presetId,
    canvasRef,
    clearSelection: () => setSelectedId(null),
  });

  // The canvas fills the entire screen as a static background layer; the
  // top bar and bottom panel float above it. This keeps the canvas size
  // independent of the soft keyboard, which would otherwise squeeze the
  // canvas to nothing when the text input is focused.
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg2 }}>
      <Animated.View style={[{ flex: 1 }, canvasShiftStyle]}>
        <Pressable
          style={{ flex: 1, paddingTop: insets.top + 4 + TOP_BAR_HEIGHT, paddingHorizontal: 16, paddingBottom: BOTTOM_PANEL_RESERVE }}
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
                selectedId={selectedId}
                onSelect={(id) => {
                  if (editingId && id !== editingId) exitTextEdit();
                  setSelectedId(id);
                }}
                onChangeOp={updateOp}
                onChangeOpStart={beginSession}
                onChangeOpEnd={endSession}
                editingId={editingId}
                onEnterEdit={enterTextEdit}
                maxWidth={w}
                maxHeight={h}
                canCropSelected={selectedOp?.op === 'drawImage'}
                onReorderSelectedUp={() => selectedId && reorderOp(selectedId, 'up')}
                onReorderSelectedDown={() => selectedId && reorderOp(selectedId, 'down')}
                onCropSelected={openCropForSelection}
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

      <View style={{ position: 'absolute', top: insets.top + 4, left: 0, right: 0 }}>
        <EditorTopBar
          canUndo={canUndo}
          canRedo={canRedo}
          onClose={() => router.back()}
          onUndo={undo}
          onRedo={redo}
          onSave={save}
        />
      </View>

      <Animated.View
        style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, bottomPanelStyle]}>
        <View style={{ minHeight: 150, justifyContent: 'flex-end' }}>
          <ToolPanel
            tool={tool}
            onAddPhoto={addPhotoSlot}
            onGallery={() => pickImage('image')}
            onCamera={takePhoto}
            onAddText={addText}
            onAddSticker={addSticker}
            onRequestNewSticker={stickerCreator.onRequestOpen}
            onOpenStickerBrowser={() => setStickerBrowserOpen(true)}
            onLongPressUserSticker={stickerCreator.onLongPressUserSticker}
            userStickerRefreshKey={stickerCreator.refreshKey}
            onCommitDraw={commitDrawing}
            onClearDraw={() => drawRef.current?.clear()}
            onBg={setBg}
            drawColor={draw.drawColor}
            drawSize={draw.drawSize}
            setDrawColor={draw.setDrawColor}
            setDrawSize={draw.setDrawSize}
            textColor={text.textColor}
            textFontId={text.textFontId}
            textSizeMultiplier={text.textSizeMultiplier}
            textStrokeColor={text.textStrokeColor}
            setTextColor={text.setTextColor}
            setTextFontId={text.setTextFontId}
            setTextSizeMultiplier={text.setTextSizeMultiplier}
            setTextStrokeColor={text.setTextStrokeColor}
          />
        </View>

        <ToolRail
          tool={tool}
          onSelect={(t) => {
            exitTextEdit();
            setTool(t);
          }}
          bottomInset={Math.max(insets.bottom, 10)}
        />
      </Animated.View>

      <StickerCreatorModal
        visible={stickerCreator.open}
        onClose={stickerCreator.onClose}
        onComplete={stickerCreator.onComplete}
      />
      <StickerBrowserSheet
        visible={stickerBrowserOpen}
        onClose={() => setStickerBrowserOpen(false)}
        onPicked={addSticker}
      />
      <StickerPublishSheet
        visible={!!stickerCreator.publishCandidate}
        previewUri={stickerCreator.publishCandidate?.fileUri ?? null}
        publishing={stickerCreator.publishing}
        onCancel={stickerCreator.onCancelPublish}
        onPublish={stickerCreator.onConfirmPublish}
      />
    </View>
  );
}
