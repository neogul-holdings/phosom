import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { LayoutPreview } from '@/components/LayoutPreview';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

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
    { id: 'custom', name: '직접 입력', desc: '원하는 비율', render: 'custom' },
  ],
  polaroid: [
    { id: 'pv', name: '세로', desc: '클래식 폴라', render: 'polaroid-v' },
    { id: 'ph', name: '가로', desc: '와이드 폴라', render: 'polaroid-h' },
  ],
  multi: [
    { id: 'mv', name: '세로 (4x1)', desc: '인생네컷 스타일', render: 'm-v4' },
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
  const [customW, setCustomW] = useState(3);
  const [customH, setCustomH] = useState(4);

  const gridCols = options.length === 3 ? 3 : 2;

  const onProceed = () => {
    const params = new URLSearchParams({ type, layout: sel });
    if (type === 'empty' && sel === 'custom') {
      params.set('ratioW', String(customW));
      params.set('ratioH', String(customH));
    }
    router.push(`/editor?${params.toString()}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top + 4 }}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <Icon name="chevron-left" size={20} color={ThemeA.ink} />
        </Pressable>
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
                      <LayoutPreview
                        render={l.render}
                        selected={isSel}
                        customW={customW}
                        customH={customH}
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
            <Text style={styles.customLabel}>비율 입력</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <NumInput value={customW} onChange={setCustomW} />
              <Text style={{ color: ThemeA.muted, fontSize: 18 }}>:</Text>
              <NumInput value={customH} onChange={setCustomH} />
            </View>
          </View>
        )}
      </ScrollView>

      {/* CTA */}
      <View style={[styles.ctaWrap, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
        <Pressable onPress={onProceed} style={styles.cta}>
          <Text style={styles.ctaText}>에디터에서 만들기</Text>
          <Icon name="arrow-right" size={18} color={ThemeA.bg} />
        </Pressable>
      </View>
    </View>
  );
}

function NumInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.numInput}>
      <Pressable style={styles.numBtn} onPress={() => onChange(Math.max(1, value - 1))}>
        <Text style={{ fontSize: 18, color: ThemeA.ink }}>−</Text>
      </Pressable>
      <Text style={styles.numValue}>{value}</Text>
      <Pressable style={styles.numBtn} onPress={() => onChange(value + 1)}>
        <Text style={{ fontSize: 18, color: ThemeA.ink }}>+</Text>
      </Pressable>
    </View>
  );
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
  numInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ThemeA.bg,
    borderRadius: 10,
    padding: 4,
  },
  numBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ThemeA.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numValue: { width: 40, textAlign: 'center', fontSize: 15, fontWeight: '700', color: ThemeA.ink },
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
