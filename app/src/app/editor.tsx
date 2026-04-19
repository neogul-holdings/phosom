import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CanvasFitter } from '@/components/editor/CanvasFitter';
import { CropModal } from '@/components/editor/CropModal';
import { DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { DrawingModal } from '@/components/editor/DrawingModal';
import { DRAW_COLORS, DRAW_SIZES, Tool } from '@/components/editor/editorConstants';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { EditorTopBar } from '@/components/editor/EditorTopBar';
import { LayerInspector } from '@/components/editor/LayerInspector';
import { TextModal } from '@/components/editor/TextModal';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';
import { ThemeA } from '@/constants/theme';
import {
  DrawImageOp,
  DrawTextOp,
  Operation,
  TakeCameraOp,
  uid,
} from '@/lib/operations';
import { packPreset } from '@/lib/preset';
import { buildStarterPreset } from '@/lib/presetFactory';
import { usePresetHistory } from '@/lib/usePresetHistory';

export default function EditorScreen() {
  const params = useLocalSearchParams<{
    type?: string;
    layout?: string;
    ratioW?: string;
    ratioH?: string;
  }>();
  const insets = useSafeAreaInsets();

  const initial = useMemo(
    () =>
      buildStarterPreset({
        type: (params.type as any) ?? 'empty',
        layout: params.layout ?? 'v',
        ratioW: params.ratioW ? Number(params.ratioW) : undefined,
        ratioH: params.ratioH ? Number(params.ratioH) : undefined,
      }),
    [],
  );

  const { preset, setPreset, undo, redo, canUndo, canRedo } =
    usePresetHistory(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('photo');

  const [textModalOpen, setTextModalOpen] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [drawOpen, setDrawOpen] = useState(false);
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

  // Randomize rotation/position of decorative elements. Photo slots keep
  // their positions so the layout intent stays intact.
  const shuffle = () => {
    setPreset((prev) => {
      const canvas = prev.operations[0] as any;
      const jitterX = () => (Math.random() - 0.5) * canvas.width * 0.06;
      const jitterY = () => (Math.random() - 0.5) * canvas.height * 0.06;
      const randomRot = () => (Math.random() - 0.5) * 30;
      const ops = prev.operations.map((op) => {
        if (op.op === 'drawText') {
          return {
            ...op,
            x: (op as DrawTextOp).x + jitterX(),
            y: (op as DrawTextOp).y + jitterY(),
            rotation: randomRot(),
          } as Operation;
        }
        if (op.op === 'drawImage' && (op as DrawImageOp).kind !== 'background') {
          return {
            ...op,
            x: (op as DrawImageOp).x + jitterX(),
            y: (op as DrawImageOp).y + jitterY(),
            rotation: randomRot(),
          } as Operation;
        }
        return op;
      });
      return { ...prev, operations: ops };
    });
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
    addOp({
      op: 'drawText',
      id: uid('text'),
      text: textDraft,
      fontSize: Math.round(canvasOp.width * 0.06),
      color: '#2b2418',
      align: 'center',
      weight: '600',
      x: canvasOp.width * 0.1,
      y: canvasOp.height * 0.45,
      width: canvasOp.width * 0.8,
      height: canvasOp.height * 0.1,
      rotation: 0,
    });
    setTextModalOpen(false);
  };

  const addSticker = (char: string, color: string) => {
    const size = canvasOp.width * 0.18;
    addOp({
      op: 'drawText',
      id: uid('sticker'),
      text: char,
      fontSize: Math.round(size),
      color,
      x: canvasOp.width * 0.4,
      y: canvasOp.height * 0.4,
      width: size * 1.4,
      height: size * 1.4,
      rotation: 0,
    });
  };

  const commitDrawing = async () => {
    if (!drawRef.current?.hasStrokes()) {
      setDrawOpen(false);
      return;
    }
    const sourceUri = await drawRef.current.captureAsPng();
    addOp({
      op: 'drawImage',
      id: uid('draw'),
      source: sourceUri,
      kind: 'drawing',
      x: 0,
      y: 0,
      width: canvasOp.width,
      height: canvasOp.height,
      rotation: 0,
    });
    setDrawOpen(false);
  };

  const save = async () => {
    try {
      const thumb = await canvasRef.current?.capture({ format: 'png' });
      const path = await packPreset({
        preset: { ...preset, meta: { ...preset.meta, updatedAt: Date.now() } },
        thumbnailUri: thumb ?? undefined,
      });
      router.replace({
        pathname: '/camera-session',
        params: { presetPath: path, title: preset.meta.name },
      });
    } catch (e) {
      console.warn('save failed', e);
      router.back();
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
        onShuffle={shuffle}
        onSave={save}
      />

      <View
        style={{ flex: 1, padding: 16, alignItems: 'center', justifyContent: 'center' }}
        onStartShouldSetResponder={() => true}
        onResponderRelease={() => setSelectedId(null)}>
        <CanvasFitter
          render={(w, h) => (
            <EditorCanvas
              ref={canvasRef}
              preset={preset}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onChangeOp={updateOp}
              maxWidth={w}
              maxHeight={h}
            />
          )}
        />
      </View>

      {selectedOp && (
        <LayerInspector
          label={selectedOp.id.split('-')[0]}
          canCrop={selectedOp.op === 'drawImage'}
          onCrop={openCropForSelection}
          onReorderUp={() => selectedId && reorderOp(selectedId, 'up')}
          onReorderDown={() => selectedId && reorderOp(selectedId, 'down')}
          onRotate={() =>
            selectedId &&
            updateOp(selectedId, {
              rotation: ((selectedOp as any).rotation ?? 0) + 15,
            } as any)
          }
          onDelete={() => selectedId && deleteOp(selectedId)}
        />
      )}

      <ToolPanel
        tool={tool}
        onAddPhoto={addPhotoSlot}
        onGallery={() => pickImage('image')}
        onAddText={() => {
          setTextDraft('');
          setTextModalOpen(true);
        }}
        onAddSticker={addSticker}
        onStartDraw={() => setDrawOpen(true)}
        onBg={setBg}
        onCropSelected={openCropForSelection}
        cropEnabled={selectedOp?.op === 'drawImage'}
        drawColor={drawColor}
        drawSize={drawSize}
        setDrawColor={setDrawColor}
        setDrawSize={setDrawSize}
      />

      <ToolRail tool={tool} onSelect={setTool} bottomInset={Math.max(insets.bottom, 10)} />

      <TextModal
        visible={textModalOpen}
        draft={textDraft}
        onChangeDraft={setTextDraft}
        onCancel={() => setTextModalOpen(false)}
        onCommit={commitText}
      />

      <DrawingModal
        visible={drawOpen}
        boardRef={drawRef}
        color={drawColor}
        size={drawSize}
        setColor={setDrawColor}
        setSize={setDrawSize}
        onClose={() => setDrawOpen(false)}
        onCommit={commitDrawing}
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
