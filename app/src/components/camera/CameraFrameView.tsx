// Renders the preset frame during a camera session. Each takeCamera slot
// progresses through three states: empty → live (active slot, shows camera
// preview) → captured (shows the photo). Other op types render normally.
//
// Preview-only: the saved composite is generated off-screen by composeFrame
// at canvas-native resolution rather than by capturing this view.

import { CameraView } from 'expo-camera';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { OpRenderer } from '@/components/editor/OpRenderer';
import { ThemeA } from '@/constants/theme';
import { type ResolveCtx } from '@/lib/assetResolve';
import {
  CreateCanvasOp,
  DrawTextOp,
  Operation,
  Preset,
  TakeCameraOp,
  getCanvas,
  getRenderOps,
} from '@/lib/operations';

type Props = {
  preset: Preset;
  /** Currently active slot index for the live preview. */
  activeSlot: number;
  /** URI per takeCamera op id for slots already captured. */
  captured: Record<string, string>;
  /** expo-camera facing. */
  facing: 'front' | 'back';
  /** expo-camera flash mode. */
  flash?: 'off' | 'auto' | 'on';
  maxWidth: number;
  maxHeight: number;
  /** Receives the CameraView so the parent can drive the shutter. */
  cameraRef?: React.MutableRefObject<CameraView | null>;
  /**
   * Per-shoot text overrides keyed by drawText op id. Applied at render
   * time only — the preset itself is never mutated.
   */
  textOverrides?: Record<string, string>;
  /** Op id whose text is currently being edited; null when not editing. */
  editingTextId?: string | null;
  /** Tap on a drawText element fires this with the op id. */
  onStartTextEdit?: (id: string) => void;
  /** TextInput onChangeText for the actively-edited drawText. */
  onChangeTextOverride?: (id: string, value: string) => void;
  /** TextInput onBlur — clears the editing state. */
  onCommitTextEdit?: () => void;
  /** Asset source resolution context — forwarded to OpRenderer. */
  resolveCtx?: ResolveCtx;
};

export function CameraFrameView({
  preset,
  activeSlot,
  captured,
  facing,
  flash,
  maxWidth,
  maxHeight,
  cameraRef,
  textOverrides,
  editingTextId,
  onStartTextEdit,
  onChangeTextOverride,
  onCommitTextEdit,
  resolveCtx,
}: Props) {
  const canvas: CreateCanvasOp = getCanvas(preset);
  const ops = getRenderOps(preset);

  const ratio = canvas.width / canvas.height;
  const boxRatio = maxWidth / maxHeight;
  let w: number;
  let h: number;
  if (ratio > boxRatio) {
    w = maxWidth;
    h = maxWidth / ratio;
  } else {
    h = maxHeight;
    w = maxHeight * ratio;
  }
  const scale = w / canvas.width;

  return (
    <View
      style={{
        width: w,
        height: h,
        backgroundColor: canvas.background ?? '#fff',
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOpacity: 0.4,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12,
      }}>
      {ops.map((op, index) => {
        const x = (op as any).x * scale;
        const y = (op as any).y * scale;
        const wi = (op as any).width * scale;
        const hi = (op as any).height * scale;
        const rot = (op as any).rotation ?? 0;
        const layerStyle = {
          position: 'absolute' as const,
          left: x,
          top: y,
          width: wi,
          height: hi,
          transform: [{ rotate: `${rot}deg` }],
          // Make paint order explicit so the single live CameraView (a
          // sibling rendered after this map) can be inserted at the active
          // slot's z-level — above the slot background but below any
          // decoration overlay drawn on top of the slots.
          zIndex: index,
        };
        if (op.op === 'takeCamera') {
          const slot = (op as TakeCameraOp).slot;
          const photo = captured[op.id];
          if (photo) {
            return (
              <View key={op.id} style={layerStyle}>
                <Image source={{ uri: photo }} style={{ flex: 1 }} contentFit="cover" />
              </View>
            );
          }
          if (slot === activeSlot) {
            return (
              <View key={op.id} style={[layerStyle, { overflow: 'hidden', backgroundColor: '#1a1a1a' }]}>
                <CameraView
                  ref={(r) => {
                    if (cameraRef) cameraRef.current = r;
                  }}
                  style={StyleSheet.absoluteFill}
                  facing={facing}
                  flash={flash}
                />
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
              </View>
            );
          }
          return (
            <View key={op.id} style={[layerStyle, styles.emptySlot]}>
              <View style={styles.emptySlotIcon}>
                <Icon name="camera" size={16} color={ThemeA.muted} />
              </View>
            </View>
          );
        }
        if (op.op === 'drawText') {
          const tx = op as DrawTextOp;
          // Show the override text (if any) so the user sees their edits
          // immediately. Empty-string override is honored — clearing the
          // text intentionally hides it.
          const override = textOverrides?.[tx.id];
          const effective: DrawTextOp =
            override !== undefined ? { ...tx, text: override } : tx;
          const editable = !tx.locked && !!onStartTextEdit;
          const isEditing = editingTextId === tx.id;
          return (
            <Pressable
              key={op.id}
              style={layerStyle}
              onPress={editable && !isEditing ? () => onStartTextEdit!(tx.id) : undefined}
              disabled={!editable}>
              <OpRenderer
                op={effective as Operation}
                displayScale={scale}
                editing={
                  isEditing
                    ? {
                        autoFocus: true,
                        onChangeText: (s) => onChangeTextOverride?.(tx.id, s),
                        onBlur: () => onCommitTextEdit?.(),
                      }
                    : undefined
                }
                resolveCtx={resolveCtx}
              />
            </Pressable>
          );
        }
        // drawImage — render normally.
        return (
          <View key={op.id} style={layerStyle}>
            <OpRenderer op={op as Operation} displayScale={scale} resolveCtx={resolveCtx} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  emptySlot: {
    backgroundColor: '#f6f0e5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlotIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ff4e4e' },
  liveText: { fontSize: 9, fontWeight: '700', color: '#ff4e4e' },
});
