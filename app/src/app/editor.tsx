import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CropModal } from '@/components/editor/CropModal';
import { DrawingBoard, DrawingBoardHandle } from '@/components/editor/DrawingBoard';
import { EditorCanvas, EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { Icon, IconName } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import {
  DrawImageOp,
  DrawTextOp,
  Operation,
  Preset,
  TakeCameraOp,
  uid,
} from '@/lib/operations';
import { packPreset } from '@/lib/preset';
import { buildStarterPreset } from '@/lib/presetFactory';
import { usePresetHistory } from '@/lib/usePresetHistory';

type Tool = 'photo' | 'text' | 'sticker' | 'draw' | 'bg';

const TEXT_FONTS = [
  { id: 'sans', label: 'Pretendard', family: 'System', weight: '600' as const },
  { id: 'round', label: '고운돋움', family: 'serif', weight: '400' as const },
  { id: 'playful', label: '개구쟁이', family: 'monospace', weight: '700' as const },
  { id: 'serif', label: 'Serif', family: 'serif', weight: '400' as const },
  { id: 'mono', label: 'Mono', family: 'monospace', weight: '500' as const },
];
const TEXT_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#e8a07b', '#d5c7e0', '#ffffff'];
const STICKERS = ['♥', '✿', '☀', '★', '✧', '☘', '✦', '✸', '✶', '♡'];
const STICKER_COLORS = ['#e06b4b', '#e8a07b', '#d9b34a', '#9fb58a', '#d5c7e0', '#edc3c1'];
const BG_COLORS = ['#ffffff', '#faf3e8', '#f6bfa0', '#c5d3b6', '#d5c7e0', '#edc3c1', '#2b2418'];
const DRAW_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#d5c7e0'];
const DRAW_SIZES = [2, 4, 6, 10];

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

  const selectedOp =
    preset.operations.find((o) => o.id === selectedId) ?? null;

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
    setPreset((prev) => {
      const ops = prev.operations.map((o) =>
        o.op === 'createCanvas' ? { ...o, background: color } : o,
      );
      return { ...prev, operations: ops };
    });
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
    const next = slots.length;
    const canvas = preset.operations[0];
    const cw = (canvas as any).width as number;
    const ch = (canvas as any).height as number;
    addOp({
      op: 'takeCamera',
      id: uid('slot'),
      slot: next,
      x: cw * 0.2,
      y: ch * 0.2,
      width: cw * 0.6,
      height: ch * 0.4,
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
    const canvas = preset.operations[0] as any;
    const w = canvas.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: asset.uri,
      kind,
      x: canvas.width * 0.25,
      y: canvas.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  };

  const addText = () => {
    setTextDraft('');
    setTextModalOpen(true);
  };

  const commitText = () => {
    if (!textDraft.trim()) {
      setTextModalOpen(false);
      return;
    }
    const canvas = preset.operations[0] as any;
    addOp({
      op: 'drawText',
      id: uid('text'),
      text: textDraft,
      fontSize: Math.round(canvas.width * 0.06),
      color: '#2b2418',
      align: 'center',
      weight: '600',
      x: canvas.width * 0.1,
      y: canvas.height * 0.45,
      width: canvas.width * 0.8,
      height: canvas.height * 0.1,
      rotation: 0,
    });
    setTextModalOpen(false);
  };

  const addSticker = (char: string, color: string) => {
    const canvas = preset.operations[0] as any;
    const size = canvas.width * 0.18;
    addOp({
      op: 'drawText',
      id: uid('sticker'),
      text: char,
      fontSize: Math.round(size),
      color,
      x: canvas.width * 0.4,
      y: canvas.height * 0.4,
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
    const uri = await drawRef.current.captureAsPng();
    const canvas = preset.operations[0] as any;
    addOp({
      op: 'drawImage',
      id: uid('draw'),
      source: uri,
      kind: 'drawing',
      x: 0,
      y: 0,
      width: canvas.width,
      height: canvas.height,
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
      {/* top bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <Icon name="close" size={18} color={ThemeA.ink} />
        </Pressable>
        <Pressable
          style={[styles.iconBtn, { opacity: canUndo ? 1 : 0.35 }]}
          onPress={undo}
          disabled={!canUndo}>
          <Icon name="rotate" size={18} color={ThemeA.ink} />
        </Pressable>
        <Pressable
          style={[styles.iconBtn, { opacity: canRedo ? 1 : 0.35 }]}
          onPress={redo}
          disabled={!canRedo}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="rotate" size={18} color={ThemeA.ink} />
          </View>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable style={styles.iconBtn} onPress={shuffle}>
          <Icon name="shuffle" size={18} color={ThemeA.ink} />
        </Pressable>
        <Pressable style={styles.saveBtn} onPress={save}>
          <Text style={styles.saveBtnText}>저장</Text>
        </Pressable>
      </View>

      {/* canvas area */}
      <View
        style={styles.canvasArea}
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

      {/* tool panel */}
      <ToolPanel
        tool={tool}
        onAddPhoto={addPhotoSlot}
        onGallery={() => pickImage('image')}
        onAddText={addText}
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

      {/* tool rail */}
      <View style={[styles.toolRail, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {(
          [
            { id: 'photo', icon: 'image', label: '사진' },
            { id: 'text', icon: 'text', label: '텍스트' },
            { id: 'sticker', icon: 'sticker', label: '스티커' },
            { id: 'draw', icon: 'pen', label: '그리기' },
            { id: 'bg', icon: 'layers', label: '배경' },
          ] as { id: Tool; icon: IconName; label: string }[]
        ).map((t) => {
          const active = tool === t.id;
          return (
            <Pressable key={t.id} onPress={() => setTool(t.id)} style={styles.toolBtn}>
              <Icon name={t.icon} size={22} color={active ? ThemeA.accent : ThemeA.ink2} />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: active ? '700' : '500',
                  color: active ? ThemeA.accent : ThemeA.ink2,
                }}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* text modal */}
      <Modal
        visible={textModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTextModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.textSheet}>
            <Text style={styles.modalTitle}>텍스트 입력</Text>
            <TextInput
              value={textDraft}
              onChangeText={setTextDraft}
              placeholder="예: 우리의 봄날"
              placeholderTextColor={ThemeA.muted}
              style={styles.textInput}
              autoFocus
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Pressable
                onPress={() => setTextModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: ThemeA.bg2 }]}>
                <Text style={{ color: ThemeA.ink, fontWeight: '600' }}>취소</Text>
              </Pressable>
              <Pressable
                onPress={commitText}
                style={[styles.modalBtn, { backgroundColor: ThemeA.ink }]}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>추가</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* drawing modal */}
      <Modal
        visible={drawOpen}
        animationType="slide"
        onRequestClose={() => setDrawOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top + 8 }}>
          <View style={styles.topBar}>
            <Pressable style={styles.iconBtn} onPress={() => setDrawOpen(false)}>
              <Icon name="close" size={18} color={ThemeA.ink} />
            </Pressable>
            <Text style={{ flex: 1, textAlign: 'center', fontWeight: '700', color: ThemeA.ink }}>그리기</Text>
            <Pressable style={styles.iconBtn} onPress={() => drawRef.current?.clear()}>
              <Icon name="trash" size={18} color={ThemeA.ink} />
            </Pressable>
            <Pressable
              onPress={commitDrawing}
              style={[styles.saveBtn, { marginLeft: 6 }]}>
              <Text style={styles.saveBtnText}>추가</Text>
            </Pressable>
          </View>
          <View style={{ flex: 1, margin: 16, borderRadius: 12, borderWidth: 1, borderColor: ThemeA.line, overflow: 'hidden' }}>
            <DrawingBoard ref={drawRef} color={drawColor} strokeWidth={drawSize} style={{ flex: 1 }} />
          </View>
          <View style={{ padding: 16, gap: 12, backgroundColor: ThemeA.bg2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {DRAW_SIZES.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setDrawSize(s)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: drawSize === s ? ThemeA.bg : 'transparent',
                  }}>
                  <View style={{ width: s * 2 + 2, height: s * 2 + 2, borderRadius: s + 1, backgroundColor: drawColor }} />
                </Pressable>
              ))}
              <View style={{ flex: 1 }} />
              {DRAW_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setDrawColor(c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: c,
                    borderWidth: 2,
                    borderColor: drawColor === c ? ThemeA.accent : 'transparent',
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* crop modal */}
      <CropModal
        visible={!!cropTargetId}
        source={cropTargetSource}
        onClose={() => setCropTargetId(null)}
        onConfirm={applyCrop}
      />
    </View>
  );
}

function CanvasFitter({ render }: { render: (w: number, h: number) => React.ReactNode }) {
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      onLayout={(e) => setDims({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      {dims && render(dims.w, dims.h)}
    </View>
  );
}

function LayerInspector({
  label,
  canCrop,
  onCrop,
  onReorderUp,
  onReorderDown,
  onRotate,
  onDelete,
}: {
  label: string;
  canCrop?: boolean;
  onCrop?: () => void;
  onReorderUp: () => void;
  onReorderDown: () => void;
  onRotate: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.inspector}>
      <View style={styles.layerTag}>
        <Text style={{ fontSize: 10, fontWeight: '700', color: ThemeA.ink }}>{label}</Text>
      </View>
      <View style={{ flex: 1 }} />
      {canCrop && <InspectorBtn icon="crop" label="자르기" onPress={onCrop ?? (() => {})} />}
      <InspectorBtn icon="chevron-right" label="위로" onPress={onReorderUp} />
      <InspectorBtn icon="chevron-left" label="아래" onPress={onReorderDown} />
      <InspectorBtn icon="rotate" label="회전" onPress={onRotate} />
      <InspectorBtn icon="trash" label="삭제" onPress={onDelete} danger />
    </View>
  );
}

function InspectorBtn({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? ThemeA.danger : ThemeA.ink;
  return (
    <Pressable onPress={onPress} style={styles.inspectorBtn}>
      <Icon name={icon} size={18} color={color} />
      <Text style={{ fontSize: 9, color, marginTop: 2 }}>{label}</Text>
    </Pressable>
  );
}

function ToolPanel({
  tool,
  onAddPhoto,
  onGallery,
  onAddText,
  onAddSticker,
  onStartDraw,
  onBg,
  onCropSelected,
  cropEnabled,
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
}: {
  tool: Tool;
  onAddPhoto: () => void;
  onGallery: () => void;
  onAddText: () => void;
  onAddSticker: (char: string, color: string) => void;
  onStartDraw: () => void;
  onBg: (c: string) => void;
  onCropSelected: () => void;
  cropEnabled: boolean;
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
}) {
  return (
    <View style={styles.toolPanel}>
      {tool === 'photo' && (
        <>
          <Text style={styles.panelLabel}>사진 영역</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <PhotoToolBtn icon="plus" label="영역 추가" onPress={onAddPhoto} />
            <PhotoToolBtn icon="image" label="갤러리" onPress={onGallery} />
            <PhotoToolBtn icon="camera" label="촬영" onPress={() => {}} />
            <PhotoToolBtn
              icon="crop"
              label="자르기"
              onPress={cropEnabled ? onCropSelected : () => {}}
              disabled={!cropEnabled}
            />
          </View>
        </>
      )}
      {tool === 'text' && (
        <>
          <Text style={styles.panelLabel}>텍스트</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <PhotoToolBtn icon="plus" label="새 텍스트" onPress={onAddText} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {TEXT_FONTS.map((f, i) => (
              <View
                key={f.id}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: i === 0 ? ThemeA.ink : ThemeA.card,
                  borderWidth: i === 0 ? 0 : 1,
                  borderColor: ThemeA.line,
                }}>
                <Text style={{ color: i === 0 ? ThemeA.bg : ThemeA.ink, fontFamily: f.family, fontWeight: f.weight }}>
                  {f.label}
                </Text>
              </View>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingTop: 8 }}>
            <Text style={styles.subLabel}>색상</Text>
            {TEXT_COLORS.map((c, i) => (
              <View
                key={c}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c,
                  borderWidth: i === 0 ? 2 : 1,
                  borderColor: i === 0 ? ThemeA.accent : ThemeA.line,
                }}
              />
            ))}
          </View>
        </>
      )}
      {tool === 'sticker' && (
        <>
          <Text style={styles.panelLabel}>스티커</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {STICKERS.map((s, i) => (
              <Pressable
                key={s}
                onPress={() => onAddSticker(s, STICKER_COLORS[i % STICKER_COLORS.length])}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: ThemeA.card,
                  borderWidth: 1,
                  borderColor: ThemeA.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ fontSize: 22, color: STICKER_COLORS[i % STICKER_COLORS.length] }}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
      {tool === 'draw' && (
        <>
          <Text style={styles.panelLabel}>브러시</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {DRAW_SIZES.map((s) => (
              <Pressable
                key={s}
                onPress={() => setDrawSize(s)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: drawSize === s ? ThemeA.bg : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <View style={{ width: s * 2 + 2, height: s * 2 + 2, borderRadius: s + 1, backgroundColor: ThemeA.ink }} />
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            {DRAW_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setDrawColor(c)}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: c,
                  borderWidth: 2,
                  borderColor: drawColor === c ? ThemeA.accent : ThemeA.line,
                }}
              />
            ))}
            <Pressable onPress={onStartDraw} style={{ marginLeft: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: ThemeA.ink }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>시작</Text>
            </Pressable>
          </View>
        </>
      )}
      {tool === 'bg' && (
        <>
          <Text style={styles.panelLabel}>배경</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {BG_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => onBg(c)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: c,
                  borderWidth: 1,
                  borderColor: ThemeA.line,
                }}
              />
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );
}

function PhotoToolBtn({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 12,
        backgroundColor: ThemeA.card,
        borderWidth: 1,
        borderColor: ThemeA.line,
        alignItems: 'center',
        gap: 4,
        opacity: disabled ? 0.4 : 1,
      }}>
      <Icon name={icon} size={20} color={ThemeA.ink} />
      <Text style={{ fontSize: 10, color: ThemeA.ink2 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeA.bg,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: ThemeA.ink,
  },
  saveBtnText: { color: ThemeA.bg, fontWeight: '700', fontSize: 13 },
  canvasArea: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    paddingHorizontal: Spacing.four,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  layerTag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: ThemeA.bg2,
  },
  inspectorBtn: { alignItems: 'center', padding: 6, minWidth: 48 },
  toolPanel: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
    minHeight: 92,
  },
  toolRail: {
    backgroundColor: ThemeA.bg,
    paddingHorizontal: 8,
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  toolBtn: { alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6 },
  panelLabel: { fontSize: 11, color: ThemeA.ink2, marginBottom: 8 },
  subLabel: { fontSize: 11, color: ThemeA.ink2, marginRight: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  textSheet: {
    backgroundColor: ThemeA.bg,
    borderRadius: Radii.xl,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: ThemeA.ink, marginBottom: 10 },
  textInput: {
    borderWidth: 1,
    borderColor: ThemeA.line,
    borderRadius: 10,
    backgroundColor: ThemeA.card,
    padding: 12,
    color: ThemeA.ink,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
});
