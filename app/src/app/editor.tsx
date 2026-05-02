import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CanvasViewport } from '@/components/editor/CanvasViewport';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { StickerCreatorModal } from '@/components/editor/StickerCreatorModal';
import {
  DRAW_COLORS,
  DRAW_SIZES,
  matchTextFontId,
  TEXT_COLORS,
  TEXT_FONTS,
  TEXT_SIZE_DEFAULT_MULTIPLIER,
  TEXT_SIZE_MAX_MULTIPLIER,
  TEXT_SIZE_MIN_MULTIPLIER,
  Tool,
} from '@/components/editor/editorConstants';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { EditorTopBar } from '@/components/editor/EditorTopBar';
import { useDrawingCommit } from '@/components/editor/hooks/useDrawingCommit';
import { useEditorSave } from '@/components/editor/hooks/useEditorSave';
import { useMediaActions } from '@/components/editor/hooks/useMediaActions';
import { useOpMutations } from '@/components/editor/hooks/useOpMutations';
import { useStickerCreator } from '@/components/editor/hooks/useStickerCreator';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';
import { ensureFont } from '@/lib/fonts/fontLoader';
import { ThemeA } from '@/constants/theme';
import { hasBundledPreset, loadBundledPreset } from '@/lib/bundledPresets';
import {
  CreateCanvasOp,
  DrawImageOp,
  DrawTextOp,
  Operation,
  Preset,
  uid,
} from '@/lib/operations';
import { loadPreset } from '@/lib/preset';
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

// Approximate heights of the floating bars used to inset the canvas area
// so it does not sit beneath them. The bars themselves render at their
// natural intrinsic size; the canvas just needs enough padding to clear
// them.
const TOP_BAR_HEIGHT = 62;
const BOTTOM_PANEL_RESERVE = 220;

function EditorBody({ initial, presetPath }: { initial: Preset; presetPath?: string }) {
  const insets = useSafeAreaInsets();
  // Reanimated tracks keyboard height on the UI thread, which is smoother
  // and cheaper than JS-side Keyboard listeners and works correctly with
  // the absolutely-positioned bottom panel.
  const keyboard = useAnimatedKeyboard();
  const bottomPanelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboard.height.value }],
  }));
  // While the user is mid-edit on a text element, slide the canvas upward
  // by the amount the keyboard overlaps the canvas area. The keyboard
  // already sits above the bottom panel (BOTTOM_PANEL_RESERVE worth of
  // padding), so we only need to scroll for the residual overlap.
  const editingActive = useSharedValue(0);
  const canvasShiftStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          -editingActive.value * Math.max(0, keyboard.height.value - BOTTOM_PANEL_RESERVE),
      },
    ],
  }));
  const { preset, setPreset, replacePreset, pushHistory, undo, redo, canUndo, canRedo } =
    usePresetHistory(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('photo');

  const [textColor, setTextColor] = useState(TEXT_COLORS[0]);
  const [textFontId, setTextFontId] = useState(TEXT_FONTS[0].id);
  const [textSizeMultiplier, setTextSizeMultiplier] = useState(TEXT_SIZE_DEFAULT_MULTIPLIER);
  const [textStrokeColor, setTextStrokeColor] = useState<string | null>(null);
  const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]);
  const [drawSize, setDrawSize] = useState(DRAW_SIZES[1]);
  const canvasRef = useRef<EditorCanvasHandle>(null);
  const drawRef = useRef<DrawingBoardHandle>(null);

  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;
  const canvasOp = preset.operations[0] as CreateCanvasOp;

  useEffect(() => {
    editingActive.value = editingId ? 1 : 0;
  }, [editingId, editingActive]);

  // Helper that ends an in-flight edit session and drops the op if the
  // user left it with no visible text. Use this everywhere the editor
  // exits edit mode (background tap, switch to another op, tool change).
  const exitEditing = () => {
    if (!editingId) return;
    const op = preset.operations.find((o) => o.id === editingId);
    if (op?.op === 'drawText' && !op.text.trim()) {
      deleteOp(editingId);
      if (selectedId === editingId) setSelectedId(null);
    }
    setEditingId(null);
  };

  // While the user is mid-edit on a text element, route mutations through
  // replacePreset so each keystroke (and any panel tweak made during the
  // edit) does not push its own undo entry. The single anchor entry was
  // already recorded when the edit session started.
  const activeSetter = editingId ? replacePreset : setPreset;
  const { updateOp, deleteOp, addOp, reorderOp, setBg } = useOpMutations(activeSetter);

  // Wrap each text-tool setter so that picking a value from the panel also
  // applies it to the currently selected drawText element, instead of only
  // affecting the next "텍스트 추가" press. The opposite direction
  // (selection → panel) is still handled by the mirror useEffect below.
  const selectedTextId = selectedOp?.op === 'drawText' ? selectedOp.id : null;
  const onTextColorChange = (c: string) => {
    setTextColor(c);
    if (selectedTextId) updateOp(selectedTextId, { color: c });
  };
  const onTextFontIdChange = (id: string) => {
    setTextFontId(id);
    const font = TEXT_FONTS.find((f) => f.id === id) ?? TEXT_FONTS[0];
    // Kick off the lazy download for this font; RN and Skia will fall
    // back to system glyphs until the bytes land. Fire-and-forget — the
    // panel subscribes to font state separately for the spinner.
    ensureFont(id).catch(() => {});
    if (selectedTextId) {
      updateOp(selectedTextId, {
        fontFamily: font.family,
        weight: font.weight,
      });
    }
  };
  const onTextSizeMultiplierChange = (v: number) => {
    setTextSizeMultiplier(v);
    if (selectedTextId) {
      updateOp(selectedTextId, { fontSize: Math.round(canvasOp.width * v) });
    }
  };
  const onTextStrokeColorChange = (c: string | null) => {
    setTextStrokeColor(c);
    if (selectedTextId) {
      updateOp(selectedTextId, { strokeColor: c ?? undefined });
    }
  };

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
    const sourceUri = (selectedOp as DrawImageOp).source;
    if (!sourceUri) return;
    const prevW = (selectedOp as DrawImageOp).width;
    const prevH = (selectedOp as DrawImageOp).height;
    const prevX = (selectedOp as DrawImageOp).x;
    const prevY = (selectedOp as DrawImageOp).y;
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
          source: result.path,
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
        } satisfies Partial<DrawImageOp>);
      }
    } catch (e) {
      const err = e as { code?: string; message?: string } | null;
      if (err?.code !== 'E_PICKER_CANCELLED') {
        Alert.alert('자르기 실패', err?.message ?? '잠시 후 다시 시도해 주세요.');
      }
    }
  };

  // Add a new empty text op and immediately enter inline edit mode so the
  // user types directly on the canvas. The keyboard shows up via the
  // autoFocus on the inline TextInput.
  const addText = () => {
    const font = TEXT_FONTS.find((f) => f.id === textFontId) ?? TEXT_FONTS[0];
    // Make sure the catalog font for the current chip is on its way to
    // the cache; rendering will fall back to system glyphs until ready.
    ensureFont(font.id).catch(() => {});
    const id = uid('text');
    addOpAndSelect({
      op: 'drawText',
      id,
      text: '',
      fontSize: Math.round(canvasOp.width * textSizeMultiplier),
      color: textColor,
      strokeColor: textStrokeColor ?? undefined,
      fontFamily: font.family,
      weight: font.weight,
      align: 'center',
      x: canvasOp.width * 0.1,
      y: canvasOp.height * 0.45,
      width: canvasOp.width * 0.8,
      height: canvasOp.height * 0.1,
      rotation: 0,
    });
    pushHistory();
    setEditingId(id);
  };

  // When the user selects an existing drawText element, switch to the text
  // tool and mirror all of the op's properties into the panel so they can
  // edit it immediately without having to re-enter every setting.
  useEffect(() => {
    const op = preset.operations.find((o) => o.id === selectedId);
    if (!op || op.op !== 'drawText') return;
    const textOp = op as DrawTextOp;
    setTool('text');
    setTextColor(textOp.color);
    setTextStrokeColor(textOp.strokeColor ?? null);
    if (canvasOp.width > 0) {
      const multiplier = textOp.fontSize / canvasOp.width;
      setTextSizeMultiplier(
        Math.min(TEXT_SIZE_MAX_MULTIPLIER, Math.max(TEXT_SIZE_MIN_MULTIPLIER, multiplier)),
      );
    }
    setTextFontId(matchTextFontId(textOp));
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const commitDrawing = useDrawingCommit({
    drawRef,
    canvasRef,
    addOp: addOpAndSelect,
  });

  const save = useEditorSave({
    preset,
    presetPath,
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
            exitEditing();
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
                  if (editingId && id !== editingId) exitEditing();
                  setSelectedId(id);
                }}
                onChangeOp={updateOp}
                editingId={editingId}
                onEnterEdit={(id) => {
                  pushHistory();
                  setEditingId(id);
                }}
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
            onLongPressUserSticker={stickerCreator.onLongPressUserSticker}
            userStickerRefreshKey={stickerCreator.refreshKey}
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
            setTextColor={onTextColorChange}
            setTextFontId={onTextFontIdChange}
            setTextSizeMultiplier={onTextSizeMultiplierChange}
            setTextStrokeColor={onTextStrokeColorChange}
          />
        </View>

        <ToolRail
          tool={tool}
          onSelect={(t) => {
            exitEditing();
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
    </View>
  );
}
