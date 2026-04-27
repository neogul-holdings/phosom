import { Image as ExpoImage } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isSignedIn } from '@/api/auth';
import { uploadFrame } from '@/api/uploadFrame';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { EditorSession } from '@/lib/editorSession';
import { CreateCanvasOp } from '@/lib/operations';
import { packPreset } from '@/lib/preset';

export default function FrameRegister() {
  const insets = useSafeAreaInsets();
  const session = EditorSession.get();
  const [name, setName] = useState(session?.preset.meta.name ?? '');
  const [desc, setDesc] = useState(session?.preset.meta.description ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) router.back();
  }, []);

  if (!session) return null;

  const register = async () => {
    if (!name.trim() || busy) return;

    if (!session.thumbnailUri) {
      Alert.alert('썸네일이 없어요', '에디터에서 썸네일을 먼저 만들어 주세요.');
      return;
    }
    if (!(await isSignedIn())) {
      Alert.alert('로그인이 필요해요', '프레임을 등록하려면 먼저 로그인해 주세요.', [
        { text: '취소', style: 'cancel' },
        { text: '로그인', onPress: () => router.push('/login') },
      ]);
      return;
    }

    const canvas = session.preset.operations.find((o) => o.op === 'createCanvas') as
      | CreateCanvasOp
      | undefined;
    if (!canvas) {
      Alert.alert('등록 실패', '프레임 크기를 확인할 수 없어요.');
      return;
    }

    setBusy(true);
    try {
      const trimmedName = name.trim();
      const trimmedDesc = desc.trim();
      const preset = {
        ...session.preset,
        meta: {
          ...session.preset.meta,
          name: trimmedName,
          description: trimmedDesc || undefined,
        },
      };
      // Pack locally first so the "내 프레임" grid still has a copy, and
      // so the upload just PUTs the same archive the user sees on disk.
      const path = await packPreset({
        preset,
        thumbnailUri: session.thumbnailUri,
      });
      const frame = await uploadFrame({
        presetUri: path,
        thumbnailUri: session.thumbnailUri,
        name: trimmedName,
        description: trimmedDesc || undefined,
        width: canvas.width,
        height: canvas.height,
      });
      EditorSession.clear();
      router.replace({ pathname: '/frame-detail', params: { presetId: frame.id } });
    } catch (e: any) {
      console.warn('register failed', e);
      Alert.alert('등록 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconBtn} onPress={() => router.back()}>
            <Icon name="close" size={18} color={ThemeA.ink} />
          </Pressable>
          <Text style={styles.title}>프레임 등록</Text>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: Spacing.five, gap: 20 }}
          keyboardShouldPersistTaps="handled">
          {session.thumbnailUri ? (
            <View style={{ alignItems: 'center' }}>
              <ExpoImage
                source={{ uri: session.thumbnailUri }}
                style={{ width: 200, height: 200, borderRadius: Radii.xl }}
                contentFit="contain"
              />
            </View>
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Icon name="image" size={36} color={ThemeA.muted} />
            </View>
          )}

          <View style={{ gap: 6 }}>
            <Text style={styles.label}>프레임 이름 *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="예: 봄날의 필름"
              placeholderTextColor={ThemeA.muted}
              style={styles.input}
              returnKeyType="next"
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={styles.label}>설명 (선택)</Text>
            <TextInput
              value={desc}
              onChangeText={setDesc}
              placeholder="이 프레임을 소개해보세요"
              placeholderTextColor={ThemeA.muted}
              style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
              multiline
            />
          </View>

          <Pressable
            onPress={register}
            disabled={busy || !name.trim()}
            style={[styles.registerBtn, { opacity: busy || !name.trim() ? 0.5 : 1 }]}>
            <Text style={styles.registerBtnText}>{busy ? '등록 중…' : '등록하기'}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
  title: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: ThemeA.ink },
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
  thumbPlaceholder: {
    width: 200,
    height: 200,
    borderRadius: Radii.xl,
    backgroundColor: ThemeA.bg2,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12, color: ThemeA.ink2, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: ThemeA.line,
    borderRadius: Radii.md,
    backgroundColor: ThemeA.card,
    padding: 12,
    color: ThemeA.ink,
    fontSize: 14,
  },
  registerBtn: {
    backgroundColor: ThemeA.accent,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  registerBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
