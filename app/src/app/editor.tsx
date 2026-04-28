import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, PixelRatio, Pressable, Text, View } from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CanvasViewport } from '@/components/editor/CanvasViewport';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { StickerCreatorModal } from '@/components/editor/StickerCreatorModal';
import {
  DRAW_COLORS,
  DRAW_SIZES,
  TEXT_COLORS,
  TEXT_FONTS,
  TEXT_SIZE_DEFAULT_MULTIPLIER,
  Tool,
} from '@/components/editor/editorConstants';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { EditorTopBar } from '@/components/editor/EditorTopBar';
import { useMediaActions } from '@/components/editor/hooks/useMediaActions';
import { useOpMutations } from '@/components/editor/hooks/useOpMutations';
import { TextModal } from '@/components/editor/TextModal';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';
import { ThemeA } from '@/constants/theme';
import { addUserSticker, deleteUserSticker } from '@/lib/assets/UserStickerStore';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { hasBundledPreset, loadBundledPreset } from '@/lib/bundledPresets';
import { EditorSession } from '@/lib/editorSession';
import {
  CreateCanvasOp,
  DrawImageOp,
  Operation,
  Preset,
  uid,
} from '@/lib/operations';
import { loadPreset, packPreset } from '@/lib/preset';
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
    ratioW?: string;
    ratioH?: string;
    presetPath?: string;
  }>();
  const type = (params.type as any) ?? 'empty';
  const layout = params.layout ?? 'v';

  const [initial, setInitial] = useState<Preset | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (params.presetPath) {
          const { preset, resolvedOperations } = await loadPreset(params.presetPath);
          if (!cancelled) setInitial({ ...preset, operations: resolvedOperations });
          return;
        }
        if (hasBundledPreset(type, layout)) {
          const { preset, operations } = await loadBundledPreset(type, layout);
          if (!cancelled) setInitial({ ...preset, operations });
          return;
        }
        const built = buildStarterPreset({
          type,
          layout,
          ratioW: params.ratioW ? Number(params.ratioW) : undefined,
          ratioH: params.ratioH ? Number(params.ratioH) : undefined,
        });
        if (!cancelled) setInitial(built);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'failed to load preset');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [type, layout, params.ratioW, params.ratioH]);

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
  return <EditorBody initial={initial} presetPath={params.presetPath} />;
}

function EditorBody({ initial, presetPath }: { initial: Preset; presetPath?: string }) {
  const insets = useSafeAreaInsets();
  const { preset, setPreset, undo, redo, canUndo, canRedo } = usePresetHistory(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('photo');

  const [textModalOpen, setTextModalOpen] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [textColor, setTextColor] = useState(TEXT_COLORS[0]);
  const [textFontId, setTextFontId] = useState(TEXT_FONTS[0].id);
  const [textSizeMultiplier, setTextSizeMultiplier] = useState(TEXT_SIZE_DEFAULT_MULTIPLIER);
  const [textStrokeColor, setTextStrokeColor] = useState<string | null>(null);
  const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]);
  const [drawSize, setDrawSize] = useState(DRAW_SIZES[1]);
  const [stickerCreatorOpen, setStickerCreatorOpen] = useState(false);
  const [userStickerRefreshKey, setUserStickerRefreshKey] = useState(0);
  const canvasRef = useRef<EditorCanvasHandle>(null);
  const drawRef = useRef<DrawingBoardHandle>(null);

  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;
  const canvasOp = preset.operations[0] as CreateCanvasOp;

  const { updateOp, deleteOp, addOp, reorderOp, setBg } = useOpMutations(setPreset);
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

  // Pop the OS-level cropper for the currently selected drawImage op.
  // We use react-native-image-crop-picker's openCropper instead of the
  // old Reanimated CropModal because the custom crop math didn't line
  // up with the manipulator output on this SDK build.
  const openCropForSelection = async () => {
    if (!selectedOp || selectedOp.op !== 'drawImage') return;
    const targetId = selectedOp.id;
    const sourceUri = (selectedOp as DrawImageOp).source;
    if (!sourceUri) return;
    try {
      const result = await ImageCropPicker.openCropper({
        path: sourceUri,
        mediaType: 'photo',
        freeStyleCropEnabled: true,
        compressImageQuality: 0.95,
        includeExif: false,
        cropperToolbarTitle: '자르기',
        cropperChooseText: '완료',
        cropperCancelText: '취소',
      });
      if (result?.path) {
        updateOp(targetId, { source: result.path } as Partial<Operation>);
      }
    } catch (e: any) {
      if (e?.code !== 'E_PICKER_CANCELLED') {
        Alert.alert('자르기 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
      }
    }
  };

  const commitText = () => {
    if (!textDraft.trim()) {
      setTextModalOpen(false);
      return;
    }
    const font = TEXT_FONTS.find((f) => f.id === textFontId) ?? TEXT_FONTS[0];
    addOpAndSelect({
      op: 'drawText',
      id: uid('text'),
      text: textDraft,
      fontSize: Math.round(canvasOp.width * textSizeMultiplier),
      color: textColor,
      strokeColor: textStrokeColor ?? undefined,
      fontFamily: font.family === 'System' ? undefined : font.family,
      align: 'center',
      weight: font.weight,
      x: canvasOp.width * 0.1,
      y: canvasOp.height * 0.45,
      width: canvasOp.width * 0.8,
      height: canvasOp.height * 0.1,
      rotation: 0,
    });
    setTextModalOpen(false);
  };

  const commitDrawing = async () => {
    if (!drawRef.current?.hasStrokes()) return;
    const bbox = drawRef.current.getBoundingBox();
    if (!bbox) return;

    const fullUri = await drawRef.current.captureAsPng();
    drawRef.current.clear();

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

    const scale = canvasRef.current?.getScale() ?? 1;
    addOpAndSelect({
      op: 'drawImage',
      id: uid('draw'),
      source: cropped.uri,
      kind: 'drawing',
      x: bbox.x / scale,
      y: bbox.y / scale,
      width: bbox.width / scale,
      height: bbox.height / scale,
      rotation: 0,
    });
  };

  const save = async () => {
    try {
      const thumb = await canvasRef.current?.capture({ format: 'png' });
      const updatedPreset = { ...preset, meta: { ...preset.meta, updatedAt: Date.now() } };

      if (presetPath) {
        const path = await packPreset({ preset: updatedPreset, thumbnailUri: thumb ?? undefined });
        // Edits land as a fresh local pack. We re-route through the
        // detail screen with promptUpload=1 so users can publish the
        // result as a new (forked) frame — server-side updates of an
        // existing frame's assets aren't supported.
        router.replace({
          pathname: '/frame-detail',
          params: { presetPath: path, promptUpload: '1' },
        });
      } else {
        EditorSession.set({ preset: updatedPreset, thumbnailUri: thumb ?? '' });
        router.push('/frame-register');
      }
    } catch (e) {
      console.warn('save failed', e);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg2, paddingTop: insets.top + 4 }}>
      <EditorTopBar
        canUndo={canUndo}
        canRedo={canRedo}
        onClose={() => router.back()}
        onUndo={undo}
        onRedo={redo}
        onSave={save}
      />

      <Pressable
        style={{ flex: 1, padding: 16 }}
        onPress={() => setSelectedId(null)}>
        <CanvasFitter
          render={(w, h) => (
            <CanvasViewport singleFingerPan={selectedId == null && tool !== 'draw'}>
              <EditorCanvas
                ref={canvasRef}
                preset={preset}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChangeOp={updateOp}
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
                      color={drawColor}
                      strokeWidth={drawSize}
                      style={{ flex: 1 }}
                    />
                  ) : undefined
                }
              />
            </CanvasViewport>
          )}
        />
      </Pressable>

      <View>
        <View style={{ height: 150, justifyContent: 'flex-end' }}>
          <ToolPanel
            tool={tool}
            onAddPhoto={addPhotoSlot}
            onGallery={() => pickImage('image')}
            onCamera={takePhoto}
            onAddText={() => {
              setTextDraft('');
              setTextModalOpen(true);
            }}
            onAddSticker={addSticker}
            onRequestNewSticker={() => setStickerCreatorOpen(true)}
            onLongPressUserSticker={(sticker) => {
              confirmDeleteFrame({
                name: '스티커',
                onDelete: async () => {
                  try {
                    await deleteUserSticker(sticker.id);
                    setUserStickerRefreshKey((n) => n + 1);
                  } catch (e) {
                    alertActionFailed('삭제 실패', e);
                  }
                },
              });
            }}
            userStickerRefreshKey={userStickerRefreshKey}
            onCommitDraw={commitDrawing}
            onClearDraw={() => drawRef.current?.clear()}
            onBg={setBg}
            drawColor={drawColor}
            drawSize={drawSize}
            setDrawColor={setDrawColor}
            setDrawSize={setDrawSize}
            textColor={textColor}
            textFontId={textFontId}
            textSizeMultiplier={textSizeMultiplier}
            textStrokeColor={textStrokeColor}
            setTextColor={setTextColor}
            setTextFontId={setTextFontId}
            setTextSizeMultiplier={setTextSizeMultiplier}
            setTextStrokeColor={setTextStrokeColor}
          />
        </View>

        <ToolRail tool={tool} onSelect={setTool} bottomInset={Math.max(insets.bottom, 10)} />
      </View>

      <TextModal
        visible={textModalOpen}
        draft={textDraft}
        onChangeDraft={setTextDraft}
        onCancel={() => setTextModalOpen(false)}
        onCommit={commitText}
      />

      <StickerCreatorModal
        visible={stickerCreatorOpen}
        onClose={() => setStickerCreatorOpen(false)}
        onComplete={async (uri) => {
          try {
            const sticker = await addUserSticker(uri);
            setStickerCreatorOpen(false);
            setUserStickerRefreshKey((n) => n + 1);
            // Drop the freshly-added sticker on the canvas as a sensible
            // default — the user just expressed intent to use it.
            addSticker(sticker.uri);
          } catch (e) {
            alertActionFailed('스티커 저장 실패', e);
          }
        }}
      />
    </View>
  );
}
