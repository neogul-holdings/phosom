// Status overlay shown while RMBG 1.4 runs.
//
// The first invocation downloads the model (a few hundred MB on a
// cold device), so we expose the progress states from the native
// module — checking, downloading (with percent / bytes), inferring,
// composing — as localized copy here.

import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { BgRemoverProgress } from 'expo-bg-remover';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  state: BgRemoverProgress | null;
  onCancel?: () => void;
};

function bytesLabel(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

function describe(state: BgRemoverProgress | null): { title: string; sub: string } {
  if (!state) return { title: '준비 중…', sub: '' };
  switch (state.stage) {
    case 'checkingModel':
      return { title: '모델 확인 중', sub: '잠시만 기다려 주세요.' };
    case 'downloading': {
      const pct = state.percent >= 0 ? `${state.percent}%` : '';
      const dl = bytesLabel(state.downloadedBytes);
      const tot = state.totalBytes != null ? bytesLabel(state.totalBytes) : null;
      const sub = tot ? `${dl} / ${tot}` : dl;
      return { title: `모델 다운로드 중${pct ? ` ${pct}` : ''}`, sub };
    }
    case 'modelReady':
      return { title: '모델 준비 완료', sub: '곧 처리를 시작합니다.' };
    case 'inferring':
      return { title: '배경 분석 중', sub: '몇 초만 기다려 주세요.' };
    case 'composing':
      return { title: '결과 합치는 중', sub: '거의 다 끝났어요.' };
  }
}

export function BgRemoveProgressModal({ visible, state, onCancel }: Props) {
  const { title, sub } = describe(state);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator color={ThemeA.accent} />
          <Text style={styles.title}>{title}</Text>
          {sub ? <Text style={styles.sub}>{sub}</Text> : null}
          {onCancel ? (
            <Pressable onPress={onCancel} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: ThemeA.bg,
    borderRadius: Radii.xl,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 15, fontWeight: '700', color: ThemeA.ink, marginTop: 6 },
  sub: { fontSize: 12, color: ThemeA.ink2, textAlign: 'center' },
  cancelBtn: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  cancelText: { fontSize: 13, fontWeight: '600', color: ThemeA.ink2 },
});
