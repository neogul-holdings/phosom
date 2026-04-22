// Renders a single operation (non-canvas) inside the editor canvas,
// in canvas-native pixel coordinates. Pure render — no gestures.

import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import {
  DrawImageOp,
  DrawTextOp,
  Operation,
  TakeCameraOp,
} from '@/lib/operations';

type Props = {
  op: Operation;
  /** Preview mode for captured photos in camera/editor playback. */
  capturedPhoto?: string;
};

export function OpRenderer({ op, capturedPhoto }: Props) {
  if (op.op === 'drawImage') return <DrawImage op={op as DrawImageOp} />;
  if (op.op === 'drawText') return <DrawText op={op as DrawTextOp} />;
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

function DrawText({ op }: { op: DrawTextOp }) {
  // RN Text has no native stroke; we approximate with a zero-offset
  // textShadow which produces an outline-like halo in the stroke color.
  // This preserves auto-wrap (numberOfLines) that an SVG rewrite would
  // lose.
  const stroke = op.strokeColor;
  const strokeW = op.strokeWidth ?? Math.max(1, Math.round((op.fontSize ?? 24) * 0.06));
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
      <Text
        numberOfLines={3}
        style={{
          color: op.color ?? ThemeA.ink,
          fontSize: op.fontSize ?? 24,
          fontWeight: (op.weight as any) ?? '500',
          fontFamily: op.fontFamily,
          textAlign: op.align ?? 'center',
          ...(stroke
            ? {
                textShadowColor: stroke,
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: strokeW,
              }
            : null),
        }}>
        {op.text}
      </Text>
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
