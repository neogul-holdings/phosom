import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, PixelRatio, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CanvasViewport } from '@/components/editor/CanvasViewport';
import { CropModal } from '@/components/editor/CropModal';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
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
import { TextModal } from '@/components/editor/TextModal';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';
import { ThemeA } from '@/constants/theme';
import { hasBundledPreset, loadBundledPreset } from '@/lib/bundledPresets';
import { EditorSession } from '@/lib/editorSession';
import {
  DrawImageOp,
  Operation,
  Preset,
  TakeCameraOp,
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
        // Load from saved preset file (editing an existing frame)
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
  const { preset, setPreset, undo, redo, canUndo, canRedo } =
    usePresetHistory(initial);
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
  const [cropTargetId, setCropTargetId] = useState<string | null>(null);
  const canvasRef = useRef<EditorCanvasHandle>(null);
  const drawRef = useRef<DrawingBoardHandle>(null);

  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;
  const canvasOp = preset.operations[0] as any;

  const updateOp = (id: string, patch: Partial<Operation>) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.map((o) =>
        o.id === id ? ({ ...o, ...patch } as Operation) : o,
      ),
    }));
  };

  const deleteOp = (id: string) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.filter((o) => o.id !== id),
    }));
    setSelectedId(null);
  };

  const addOp = (op: Operation) => {
    setPreset((prev) => ({ ...prev, operations: [...prev.operations, op] }));
    setSelectedId(op.id);
  };

  const reorderOp = (id: string, dir: 'up' | 'down') => {
    setPreset((prev) => {
      const ops = [...prev.operations];
      const idx = ops.findIndex((o) => o.id === id);
      if (idx < 0) return prev;
      const swapIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (swapIdx < 1 || swapIdx >= ops.length) return prev;
      [ops[idx], ops[swapIdx]] = [ops[swapIdx], ops[idx]];
      return { ...prev, operations: ops };
    });
  };

  const setBg = (color: string) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.map((o) =>
        o.op === 'createCanvas' ? { ...o, background: color } : o,
      ),
    }));
  };

  // Crop is only meaningful for drawImage ops. Inspector + photo tool both
  // call this to open the crop modal for the current drawImage selection.
  const openCropForSelection = () => {
    if (!selectedOp || selectedOp.op !== 'drawImage') return;
    setCropTargetId(selectedOp.id);
  };

  const applyCrop = (newUri: string) => {
    if (!cropTargetId) return;
    updateOp(cropTargetId, { source: newUri } as Partial<Operation>);
    setCropTargetId(null);
  };

  const cropTargetSource =
    (cropTargetId &&
      (preset.operations.find((o) => o.id === cropTargetId) as DrawImageOp | undefined)
        ?.source) ||
    undefined;

  const addPhotoSlot = () => {
    const slots = preset.operations.filter((o) => o.op === 'takeCamera') as TakeCameraOp[];
    addOp({
      op: 'takeCamera',
      id: uid('slot'),
      slot: slots.length,
      x: canvasOp.width * 0.2,
      y: canvasOp.height * 0.2,
      width: canvasOp.width * 0.6,
      height: canvasOp.height * 0.4,
      rotation: 0,
    });
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: asset.uri,
      kind: 'image',
      x: canvasOp.width * 0.25,
      y: canvasOp.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  };

  const pickImage = async (kind: DrawImageOp['kind'] = 'image') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: asset.uri,
      kind,
      x: canvasOp.width * 0.25,
      y: canvasOp.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  };

  const commitText = () => {
    if (!textDraft.trim()) {
      setTextModalOpen(false);
      return;
    }
    const font = TEXT_FONTS.find((f) => f.id === textFontId) ?? TEXT_FONTS[0];
    addOp({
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

  const addSticker = (uri: string) => {
    const size = canvasOp.width * 0.25;
    addOp({
      op: 'drawImage',
      id: uid('sticker'),
      source: uri,
      kind: 'sticker',
      x: canvasOp.width * 0.375,
      y: canvasOp.height * 0.375,
      width: size,
      height: size,
      rotation: 0,
    });
  };

  const commitDrawing = async () => {
    if (!drawRef.current?.hasStrokes()) return;
    const bbox = drawRef.current.getBoundingBox();
    if (!bbox) return;

    const fullUri = await drawRef.current.captureAsPng();
    drawRef.current.clear();

    // captureRef captures at device pixel resolution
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

    // Convert display coords → canvas-native coords
    const scale = canvasRef.current?.getScale() ?? 1;
    addOp({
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
        // Editing an existing frame — overwrite and go back to detail
        const path = await packPreset({ preset: updatedPreset, thumbnailUri: thumb ?? undefined });
        router.replace({ pathname: '/frame-detail', params: { presetPath: path } });
      } else {
        // New frame — go to registration screen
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

      {/* Tap-to-deselect for empty space, without claiming every touch —
          Pressable only fires on a true tap (no movement), so element
          pinch/pan gestures aren't starved of touch events. */}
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
                onDeleteSelected={() => selectedId && deleteOp(selectedId)}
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

      {/* Bottom cluster: ToolPanel + ToolRail stay in flow. The panel is
          wrapped in a fixed-height slot anchored to the bottom so the
          canvas area above stays the same size regardless of which tool
          tab is active. Short panels leave transparent space above them
          instead of stretching the canvas. Per-selection actions are
          rendered inside the canvas as a floating popover anchored to
          the selected element. */}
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

      <CropModal
        visible={!!cropTargetId}
        source={cropTargetSource}
        onClose={() => setCropTargetId(null)}
        onConfirm={applyCrop}
      />
    </View>
  );
}
