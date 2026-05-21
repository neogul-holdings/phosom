import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { LayoutThumb } from '@/components/LayoutThumb';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { MAX_CANVAS_DIM, MIN_CANVAS_DIM } from '@/lib/presetFactory';

type Render =
  | 'portrait'
  | 'landscape'
  | 'custom'
  | 'polaroid-v'
  | 'polaroid-h'
  | 'm-v4'
  | 'm-sq'
  | 'm-h4';

type LayoutOpt = { id: string; name: string; desc: string; render: Render };

const LAYOUTS: Record<string, LayoutOpt[]> = {
  empty: [
    { id: 'v', name: '세로', desc: '9:16 세로형', render: 'portrait' },
    { id: 'h', name: '가로', desc: '16:9 가로형', render: 'landscape' },
    { id: 'custom', name: '직접 입력', desc: '원하는 해상도', render: 'custom' },
  ],
  polaroid: [
    { id: 'pv', name: '세로', desc: '클래식 폴라', render: 'polaroid-v' },
    { id: 'ph', name: '가로', desc: '와이드 폴라', render: 'polaroid-h' },
  ],
  multi: [
    { id: 'mv', name: '세로 (4x1)', desc: '클래식 네 컷 스타일', render: 'm-v4' },
    { id: 'msq', name: '정방형 (2x2)', desc: '2x2 그리드', render: 'm-sq' },
    { id: 'mh', name: '가로 (1x4)', desc: '와이드 스트립', render: 'm-h4' },
  ],
};

const NAMES: Record<string, string> = {
  empty: '빈 프레임',
  polaroid: '폴라로이드',
  multi: '멀티샷',
};

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export default function CreateLayoutScreen() {
  const { type: rawType } = useLocalSearchParams<{ type?: string }>();
  const type = (rawType ?? 'empty') as keyof typeof LAYOUTS;
  const insets = useSafeAreaInsets();

  const options = LAYOUTS[type] ?? LAYOUTS.empty;
  const [sel, setSel] = useState(options[0]?.id);
  // Resolution in pixels. Stored as strings so the user can clear a
  // field without it snapping back to "0"; clamping happens on blur and
  // before navigating to the editor.
  const [customW, setCustomW] = useState('1080');
  const [customH, setCustomH] = useState('1920');
  const parsedW = parseInt(customW, 10);
  const parsedH = parseInt(customH, 10);
  const customValid =
    Number.isFinite(parsedW) &&
    Number.isFinite(parsedH) &&
    parsedW >= MIN_CANVAS_DIM &&
    parsedH >= MIN_CANVAS_DIM &&
    parsedW <= MAX_CANVAS_DIM &&
    parsedH <= MAX_CANVAS_DIM;

  const gridCols = options.length === 3 ? 3 : 2;

  const onChangeDim = (setter: (v: string) => void) => (text: string) => {
    // Numeric keyboards on Android still let through stray characters via
    // some IMEs, so strip anything non-digit defensively.
    setter(text.replace(/\D/g, ''));
  };

  const onBlurDim = (raw: string, setter: (v: string) => void) => () => {
    if (raw === '') return;
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) {
      setter('');
      return;
    }
    const clamped = Math.max(MIN_CANVAS_DIM, Math.min(MAX_CANVAS_DIM, n));
    setter(String(clamped));
  };

  const ctaDisabled = type === 'empty' && sel === 'custom' && !customValid;

  const onProceed = () => {
    if (ctaDisabled) return;
    const params = new URLSearchParams({ type, layout: sel });
    if (type === 'empty' && sel === 'custom') {
      params.set('width', String(parsedW));
      params.set('height', String(parsedH));
    }
    router.push(`/editor?${params.toString()}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top + 4 }}>
      <View style={styles.topBar}>
        <RoundIconButton icon="chevron-left" iconSize={20} onPress={() => router.back()} />
        <Text style={styles.topTitle}>{NAMES[type]}</Text>
        <Text style={styles.stepCount}>2 / 2</Text>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.six }}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: '100%' }]} />
        </View>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Text style={styles.h1}>레이아웃을 골라주세요</Text>
        <Text style={styles.sub}>원하는 방향과 비율을 선택하세요</Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: Spacing.five, gap: 12 }}>
          {chunk(options, gridCols).map((row, ri) => (
            <View key={ri} style={{ flexDirection: 'row', gap: 12 }}>
              {row.map((l) => {
                const isSel = l.id === sel;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => setSel(l.id)}
                    style={[
                      styles.optCard,
                      {
                        flex: 1,
                        backgroundColor: isSel ? ThemeA.ink : ThemeA.card,
                        borderColor: isSel ? ThemeA.ink : ThemeA.line,
                      },
                    ]}>
                    <View style={{ height: 80, alignItems: 'center', justifyContent: 'center' }}>
                      <LayoutThumb
                        render={l.render}
                        selected={isSel}
                        customW={Number.isFinite(parsedW) ? parsedW : 1080}
                        customH={Number.isFinite(parsedH) ? parsedH : 1920}
                      />
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text
                        style={[
                          styles.optTitle,
                          { color: isSel ? ThemeA.bg : ThemeA.ink },
                        ]}>
                        {l.name}
                      </Text>
                      <Text
                        style={[
                          styles.optDesc,
                          { color: isSel ? ThemeA.bg : ThemeA.ink2, opacity: isSel ? 0.7 : 1 },
                        ]}>
                        {l.desc}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              {Array.from({ length: gridCols - row.length }).map((_, i) => (
                <View key={`pad-${i}`} style={{ flex: 1 }} />
              ))}
            </View>
          ))}
        </View>

        {type === 'empty' && sel === 'custom' && (
          <View style={styles.customPanel}>
            <Text style={styles.customLabel}>해상도 입력 (px)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <PxInput
                value={customW}
                onChangeText={onChangeDim(setCustomW)}
                onBlur={onBlurDim(customW, setCustomW)}
              />
              <Text style={{ color: ThemeA.muted, fontSize: 16 }}>×</Text>
              <PxInput
                value={customH}
                onChangeText={onChangeDim(setCustomH)}
                onBlur={onBlurDim(customH, setCustomH)}
              />
            </View>
            <Text style={styles.customHint}>
              {customValid
                ? `${formatAspect(parsedW, parsedH)} · ${MIN_CANVAS_DIM}–${MAX_CANVAS_DIM}px 범위`
                : `각 변은 ${MIN_CANVAS_DIM}–${MAX_CANVAS_DIM}px 사이여야 해요`}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* CTA */}
      <View style={[styles.ctaWrap, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
        <Pressable
          onPress={onProceed}
          disabled={ctaDisabled}
          style={[styles.cta, ctaDisabled && { opacity: 0.5 }]}>
          <Text style={styles.ctaText}>에디터에서 만들기</Text>
          <Icon name="arrow-right" size={18} color={ThemeA.bg} />
        </Pressable>
      </View>
    </View>
  );
}

function PxInput({
  value,
  onChangeText,
  onBlur,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      keyboardType="number-pad"
      maxLength={4}
      placeholder="1080"
      placeholderTextColor={ThemeA.muted}
      style={styles.pxInput}
    />
  );
}

// Reduce a width × height pair to its simplest integer aspect ratio for
// display ("1080×1920" → "9:16"). Non-clean ratios (where the simplified
// pair has a side > 100) fall back to a decimal hint instead of showing
// something unhelpful like "47:83".
function formatAspect(w: number, h: number): string {
  const wi = Math.round(w);
  const hi = Math.round(h);
  if (wi <= 0 || hi <= 0) return '';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(wi, hi);
  const rw = wi / g;
  const rh = hi / g;
  if (rw <= 100 && rh <= 100) return `${rw}:${rh} 비율`;
  return `약 ${(w / h).toFixed(2)} : 1`;
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  stepCount: { fontSize: 12, color: ThemeA.ink2 },
  progressTrack: { height: 3, borderRadius: 2, backgroundColor: ThemeA.line, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: ThemeA.accent },
  h1: {
    fontSize: 22,
    fontWeight: '700',
    color: ThemeA.ink,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  sub: { fontSize: 13, color: ThemeA.ink2 },
  optCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 10,
  },
  optTitle: { fontSize: 13, fontWeight: '700' },
  optDesc: { fontSize: 10, marginTop: 2 },
  customPanel: {
    margin: Spacing.five,
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: ThemeA.line,
    padding: 20,
  },
  customLabel: { fontSize: 12, color: ThemeA.ink2, marginBottom: 10 },
  pxInput: {
    flex: 1,
    backgroundColor: ThemeA.bg,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  customHint: {
    fontSize: 11,
    color: ThemeA.ink2,
    marginTop: 10,
    textAlign: 'center',
  },
  ctaWrap: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
  cta: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: ThemeA.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { color: ThemeA.bg, fontSize: 15, fontWeight: '700' },
});
