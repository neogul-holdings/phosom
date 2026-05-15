// 탐색 화면이 오프라인일 때 본체 대신 보여주는 안내 + 재시도 버튼.
// 단독으로 화면 전체를 차지하는 풀스크린 placeholder라 explore.tsx에서
// 분리해 두는 게 본체 가독성에 도움이 된다.
//
// 재시도는 probeOnline()을 부르고 결과에 따라 OnlineStatus가 다시
// online으로 돌아가면 부모(ExploreScreen)가 본 트리를 다시 렌더 — 이
// 컴포넌트 자체는 busy 표시만 책임진다.

import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { probeOnline } from '@/online';

type Props = {
  insetsTop: number;
};

export function ExploreOfflinePlaceholder({ insetsTop }: Props) {
  const [busy, setBusy] = useState(false);
  const onRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await probeOnline();
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.root, { paddingTop: insetsTop + 4 }]}>
      <View style={styles.content}>
        <Icon name="search" size={28} color={ThemeA.muted} />
        <Text style={styles.title}>오프라인이에요</Text>
        <Text style={styles.body}>
          탐색은 다른 사람의 프레임과 스티커를 모아 보여주는 곳이라{'\n'}
          연결되어야 콘텐츠를 가져올 수 있어요.
        </Text>
        <Pressable style={styles.retry} onPress={onRetry} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={ThemeA.ink} />
          ) : (
            <Text style={styles.retryText}>다시 시도</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 10, paddingHorizontal: Spacing.six },
  title: { fontSize: 18, fontWeight: '700', color: ThemeA.ink, marginTop: 8 },
  body: { fontSize: 13, color: ThemeA.ink2, textAlign: 'center', lineHeight: 19 },
  retry: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  retryText: { fontSize: 13, color: ThemeA.ink, fontWeight: '700' },
});
