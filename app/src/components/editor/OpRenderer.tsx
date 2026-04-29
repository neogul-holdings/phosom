// Renders a single operation (non-canvas) inside the editor canvas,
// in canvas-native pixel coordinates. Pure render — no gestures.

import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import {
  DrawImageOp,
  DrawTextOp,
  Operation,
  TakeCameraOp,
} from '@/lib/operations';

export type TextEditingProps = {
  /** Live value driven by the parent — same source of truth as op.text. */
  onChangeText: (s: string) => void;
  autoFocus?: boolean;
  onBlur?: () => void;
};

type Props = {
  op: Operation;
  /** Preview mode for captured photos in camera/editor playback. */
  capturedPhoto?: string;
  /**
   * Display pixels per canvas-native pixel. Element bounds (x/y/width/height)
   * are scaled by the parent but fontSize/strokeWidth are intrinsic so we
   * apply the scale inside DrawText to keep text proportional to the canvas.
   */
  displayScale?: number;
  /** When set on a drawText op, render an inline TextInput instead of Text. */
  editing?: TextEditingProps;
};

export function OpRenderer({ op, capturedPhoto, displayScale = 1, editing }: Props) {
  if (op.op === 'drawImage') return <DrawImage op={op as DrawImageOp} />;
  if (op.op === 'drawText')
    return <DrawText op={op as DrawTextOp} displayScale={displayScale} editing={editing} />;
  if (op.op === 'takeCamera') return <TakeCamera op={op as TakeCameraOp} capturedPhoto={capturedPhoto} />;
  return null;
}

function DrawImage({ op }: { op: DrawImageOp }) {
  // `fill` stretches the image to the bbox so corner-drag resize works
  // as a free (non-uniform) resize for user-imported photos. Drawings
  // were captured at canvas aspect already so either mode is fine, but
  // `fill` keeps behaviour uniform across kinds.
  const fit: 'fill' | 'contain' | 'cover' =
    op.kind === 'background' ? 'cover' : 'fill';
  return (
    <View style={{ width: '100%', height: '100%', opacity: op.opacity ?? 1 }}>
      <Image
        source={{ uri: op.source }}
        style={StyleSheet.absoluteFill}
        contentFit={fit}
      />
    </View>
  );
}

function DrawText({
  op,
  displayScale,
  editing,
}: {
  op: DrawTextOp;
  displayScale: number;
  editing?: TextEditingProps;
}) {
  // RN Text has no native stroke; we approximate with a zero-offset
  // textShadow which produces an outline-like halo in the stroke color.
  // This preserves auto-wrap (numberOfLines) that an SVG rewrite would
  // lose.
  const stroke = op.strokeColor;
  const baseFontSize = op.fontSize ?? 24;
  const baseStrokeW = op.strokeWidth ?? Math.max(1, Math.round(baseFontSize * 0.06));
  const fontSize = baseFontSize * displayScale;
  const strokeW = baseStrokeW * displayScale;
  const textStyle = {
    color: op.color ?? ThemeA.ink,
    fontSize,
    fontWeight: (op.weight as any) ?? '500',
    fontFamily: op.fontFamily,
    textAlign: (op.align ?? 'center') as 'left' | 'center' | 'right',
    ...(stroke
      ? {
          textShadowColor: stroke,
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: strokeW,
        }
      : null),
  };
  return (
    <View
      style={{
        width: '100%',
        height: '100%',
        opacity: op.opacity ?? 1,
        alignItems:
          op.align === 'right' ? 'flex-end' : op.align === 'left' ? 'flex-start' : 'center',
        justifyContent: 'center',
      }}>
      {editing ? (
        <TextInput
          value={op.text}
          onChangeText={editing.onChangeText}
          onBlur={editing.onBlur}
          autoFocus={editing.autoFocus}
          multiline
          scrollEnabled={false}
          style={[textStyle, { width: '100%', padding: 0, margin: 0 }]}
        />
      ) : (
        <Text numberOfLines={3} style={textStyle}>
          {op.text}
        </Text>
      )}
    </View>
  );
}

function TakeCamera({ op, capturedPhoto }: { op: TakeCameraOp; capturedPhoto?: string }) {
  if (capturedPhoto) {
    return (
      <Image
        source={{ uri: capturedPhoto }}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
      />
    );
  }
  return (
    <View style={styles.slot}>
      <View style={styles.slotIcon}>
        <Icon name="camera" size={18} color={ThemeA.muted} />
      </View>
      <Text style={styles.slotLabel}>사진 {op.slot + 1}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f6f0e5',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#d4c5a9',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  slotIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotLabel: { fontSize: 11, color: ThemeA.muted, fontWeight: '600' },
});
