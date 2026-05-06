import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { DraftsList } from '@/components/create/DraftsList';
import { Icon } from '@/components/Icon';
import { FrameTypeThumb } from '@/components/FrameTypeThumb';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA, Tone } from '@/constants/theme';
import { deleteDraft, listDrafts, type DraftSummary } from '@/lib/drafts';

type TypeItem = {
  id: 'empty' | 'polaroid' | 'multi';
  title: string;
  desc: string;
  tone: Tone;
};

const TYPES: TypeItem[] = [
  { id: 'empty', title: '빈 프레임', desc: '처음부터 자유롭게', tone: 'mono' },
  { id: 'polaroid', title: '폴라로이드', desc: '클래식 즉석 사진', tone: 'peach' },
  { id: 'multi', title: '멀티샷', desc: '여러 컷 한 번에', tone: 'sage' },
];

export default function CreateStep1() {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);

  const reload = useCallback(async () => {
    setDrafts(await listDrafts());
  }, []);

  // Refresh whenever the tab gains focus so a draft saved in the editor
  // shows up the moment the user navigates back here.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const handleDelete = useCallback(
    async (id: string) => {
      const ok = await dialog.confirm({
        title: '드래프트 버리기',
        message: '이 작업을 삭제할까요? 되돌릴 수 없어요.',
        confirmText: '버리기',
        cancelText: '취소',
      });
      if (!ok) return;
      await deleteDraft(id);
      reload();
    },
    [dialog, reload],
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
      showsVerticalScrollIndicator={false}>
      {/* top bar */}
      <View style={styles.topBar}>
        <RoundIconButton icon="chevron-left" iconSize={20} onPress={() => router.back()} />
        <Text style={styles.topTitle}>새 프레임 만들기</Text>
        <Text style={styles.stepCount}>1 / 2</Text>
      </View>

      {/* progress */}
      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.six }}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: '50%' }]} />
        </View>
      </View>

      <DraftsList drafts={drafts} onDelete={handleDelete} />

      {/* heading */}
      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Text style={styles.h1}>어떤 스타일로{'\n'}시작할까요?</Text>
        <Text style={styles.sub}>프레임 종류를 선택해주세요</Text>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, gap: 14 }}>
        {TYPES.map((t) => (
          <Pressable
            key={t.id}
            style={styles.typeCard}
            onPress={() => router.push(`/create-layout?type=${t.id}`)}>
            <View style={styles.typePreview}>
              <FrameTypeThumb type={t.id} tone={t.tone} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.typeTitle}>{t.title}</Text>
              <Text style={styles.typeDesc}>{t.desc}</Text>
            </View>
            <Icon name="chevron-right" size={20} color={ThemeA.muted} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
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
  topTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  stepCount: { fontSize: 12, color: ThemeA.ink2 },
  progressTrack: { height: 3, borderRadius: 2, backgroundColor: ThemeA.line, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: ThemeA.accent },
  h1: {
    fontSize: 22,
    fontWeight: '700',
    color: ThemeA.ink,
    letterSpacing: -0.5,
    lineHeight: 29,
    marginBottom: 6,
  },
  sub: { fontSize: 13, color: ThemeA.ink2 },
  typeCard: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xxl,
    borderWidth: 1,
    borderColor: ThemeA.line,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  typePreview: {
    width: 92,
    height: 92,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  typeTitle: { fontSize: 16, fontWeight: '700', color: ThemeA.ink, marginBottom: 3 },
  typeDesc: { fontSize: 12, color: ThemeA.ink2 },
});
