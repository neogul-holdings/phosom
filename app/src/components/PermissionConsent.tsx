// First-launch permission consent overlay required by KCC (방송미디어
// 통신위원회) "앱 접근권한 안내" guideline. Shown once before any feature
// can request a runtime permission, so users see a plain-language list of
// what Phosom will ask for and why. The actual OS permission dialogs
// still happen contextually at point of use — this screen only informs
// and acknowledges.
//
// Bump CONSENT_KEY when the permission set changes so existing users see
// the updated notice on the next launch.

import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

const CONSENT_KEY = 'phosom.permissionConsent.v1';

type ConsentStatus = 'loading' | 'show' | 'done';

type Permission = {
  icon: IconName;
  label: string;
  detail: string;
};

const REQUIRED_PERMISSIONS: Permission[] = [
  {
    icon: 'camera',
    label: '카메라',
    detail: '프레임 안에 사진을 촬영하기 위해 사용됩니다.',
  },
  {
    icon: 'image',
    label: '사진',
    detail: '갤러리에서 사진을 가져오거나 합성된 결과물을 저장하기 위해 사용됩니다.',
  },
];

export function usePermissionConsent() {
  const [status, setStatus] = useState<ConsentStatus>('loading');

  useEffect(() => {
    let cancelled = false;
    SecureStore.getItemAsync(CONSENT_KEY)
      .then((v) => {
        if (cancelled) return;
        setStatus(v === 'yes' ? 'done' : 'show');
      })
      .catch(() => {
        // SecureStore failure on first launch — assume not consented yet.
        if (!cancelled) setStatus('show');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const acknowledge = () => {
    SecureStore.setItemAsync(CONSENT_KEY, 'yes').catch((err) => {
      console.warn('[phosom:consent] acknowledge: SecureStore.setItemAsync failed', err);
    });
    setStatus('done');
  };

  return { status, acknowledge };
}

type Props = {
  visible: boolean;
  onAcknowledge: () => void;
};

export function PermissionConsent({ visible, onAcknowledge }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => {
        // Block the hardware back button — consent is required.
      }}>
      <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>앱 접근권한 안내</Text>
          <Text style={styles.intro}>
            Phosom이 원활히 작동하기 위해 다음 권한이 사용됩니다. 권한은 기능을
            처음 사용할 때 운영체제 화면을 통해 요청되며, 사용자가 허용한 범위
            안에서만 사용됩니다.
          </Text>

          <Text style={styles.sectionLabel}>필수 접근권한</Text>
          {REQUIRED_PERMISSIONS.map((p) => (
            <View key={p.label} style={styles.row}>
              <View style={styles.iconBubble}>
                <Icon name={p.icon} size={18} color={ThemeA.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{p.label}</Text>
                <Text style={styles.rowDetail}>{p.detail}</Text>
              </View>
            </View>
          ))}

          <Text style={styles.sectionLabel}>선택 접근권한</Text>
          <Text style={styles.optionalNote}>
            현재 선택 권한은 사용하지 않습니다.
          </Text>

          <View style={styles.footer}>
            <Text style={styles.footerLine}>
              · 권한은 기기의 [설정 &gt; 앱 &gt; Phosom &gt; 권한]에서 언제든지
              변경할 수 있습니다.
            </Text>
            <Text style={styles.footerLine}>
              · 필수 권한을 거부하면 카메라·갤러리 기능이 제한될 수 있습니다.
            </Text>
          </View>
        </ScrollView>

        <Pressable style={styles.cta} onPress={onAcknowledge}>
          <Text style={styles.ctaLabel}>확인했어요</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ThemeA.bg,
    paddingHorizontal: 24,
  },
  scroll: {
    paddingBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: ThemeA.ink,
    marginBottom: 12,
  },
  intro: {
    fontSize: 14,
    lineHeight: 21,
    color: ThemeA.muted,
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeA.ink,
    marginTop: 16,
    marginBottom: 10,
    letterSpacing: 0.4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 10,
  },
  iconBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: ThemeA.ink,
    marginBottom: 2,
  },
  rowDetail: {
    fontSize: 13,
    lineHeight: 19,
    color: ThemeA.muted,
  },
  optionalNote: {
    fontSize: 13,
    color: ThemeA.muted,
    paddingVertical: 4,
  },
  footer: {
    marginTop: 24,
    gap: 6,
  },
  footerLine: {
    fontSize: 12,
    lineHeight: 18,
    color: ThemeA.muted,
  },
  cta: {
    backgroundColor: ThemeA.ink,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});
