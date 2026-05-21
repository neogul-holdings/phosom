import React from 'react';
import { View } from 'react-native';

import { ThemeA } from '@/constants/theme';

type Props = {
  render:
    | 'portrait'
    | 'landscape'
    | 'custom'
    | 'polaroid-v'
    | 'polaroid-h'
    | 'm-v4'
    | 'm-sq'
    | 'm-h4';
  selected?: boolean;
  customW?: number;
  customH?: number;
};

export function LayoutThumb({
  render,
  selected = false,
  customW = 3,
  customH = 4,
}: Props) {
  // The selected card has dark ink as its surface, so the thumb stroke
  // flips to the bg tone for contrast. Stays in sync with ThemeA so a
  // theme refresh ripples here automatically.
  const stroke = selected ? ThemeA.bg : ThemeA.ink;
  const fill = selected ? 'rgba(254,240,236,0.12)' : 'rgba(44,44,42,0.05)';

  if (render === 'portrait') return <Rect w={42} h={66} stroke={stroke} fill={fill} />;
  if (render === 'landscape') return <Rect w={72} h={44} stroke={stroke} fill={fill} />;
  if (render === 'custom') {
    const r = customW / customH;
    const h = 62;
    const w = Math.min(h * r, 80);
    return <Rect w={w} h={h} stroke={stroke} fill={fill} dashed />;
  }
  if (render === 'polaroid-v') return <Polaroid w={44} h={56} stroke={stroke} fill={fill} />;
  if (render === 'polaroid-h') return <Polaroid w={66} h={44} stroke={stroke} fill={fill} />;
  if (render === 'm-v4') return <Grid cols={1} rows={4} w={26} h={70} stroke={stroke} fill={fill} />;
  if (render === 'm-sq') return <Grid cols={2} rows={2} w={58} h={58} stroke={stroke} fill={fill} />;
  if (render === 'm-h4') return <Grid cols={4} rows={1} w={80} h={24} stroke={stroke} fill={fill} />;
  return null;
}

function Rect({ w, h, stroke, fill, dashed }: { w: number; h: number; stroke: string; fill: string; dashed?: boolean }) {
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: 4,
        borderWidth: 1.5,
        borderStyle: dashed ? 'dashed' : 'solid',
        borderColor: stroke,
        backgroundColor: fill,
      }}
    />
  );
}

function Polaroid({ w, h, stroke, fill }: { w: number; h: number; stroke: string; fill: string }) {
  return (
    <View
      style={{
        width: w,
        height: h,
        borderWidth: 1.5,
        borderColor: stroke,
        backgroundColor: fill,
        borderRadius: 2,
        paddingTop: 3,
        paddingHorizontal: 3,
        paddingBottom: 10,
      }}>
      <View style={{ flex: 1, backgroundColor: stroke, opacity: 0.3, borderRadius: 1 }} />
    </View>
  );
}

function Grid({
  cols,
  rows,
  w,
  h,
  stroke,
  fill,
}: {
  cols: number;
  rows: number;
  w: number;
  h: number;
  stroke: string;
  fill: string;
}) {
  return (
    <View
      style={{
        width: w,
        height: h,
        borderWidth: 1.5,
        borderColor: stroke,
        backgroundColor: fill,
        padding: 2,
        borderRadius: 3,
        gap: 2,
      }}>
      {Array.from({ length: rows }).map((_, r) => (
        <View key={r} style={{ flex: 1, flexDirection: 'row', gap: 2 }}>
          {Array.from({ length: cols }).map((_, c) => (
            <View
              key={c}
              style={{ flex: 1, backgroundColor: stroke, opacity: 0.3, borderRadius: 1 }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
