// Profile edit screen — change nickname or avatar.
//
// Reached from the mypage ProfileCard. Both fields are independently
// editable: the form tracks dirty bits per-field and PATCH only sends
// what actually changed. Nickname uses the same debounced
// availability check as the signup setup screen.
//
// Avatar: pick from gallery → upload via presigned URL with
// `prefix=PROFILES` → embed the resulting CloudFront fileUrl in the
// PATCH body.

import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { Image as ExpoImage } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import {
  contentTypeForExt,
  fetchCurrentUser,
  getPresignedUrl,
  updateProfile,
  useCurrentUser,
  withdrawAccount,
} from '@/online';
import {
  NicknameField,
  useNicknameAvailability,
} from '@/components/profile';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA, TonePairs, type Tone } from '@/constants/theme';
import { alertActionFailed, confirmWithdraw } from '@/lib/dialogs';

const TAG = '[phosom:user]';

const AVATAR_TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

function toneForId(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function extOfImageAsset(uri: string, mimeType: string | null | undefined): string {
  // Prefer the picker-supplied mime type because some content URIs
  // ("content://media/external/images/…") don't have a usable file
  // extension. Fall back to the URI's tail when mime is missing.
  if (mimeType?.startsWith('image/')) {
    const ext = mimeType.slice('image/'.length);
    if (ext === 'jpg') return 'jpeg';
    return ext;
  }
  const cleaned = uri.split(/[?#]/, 1)[0];
  const dot = cleaned.lastIndexOf('.');
  return dot >= 0 ? cleaned.slice(dot + 1).toLowerCase() : 'png';
}

export default function ProfileEditScreen() {
  const insets = useSafeAreaInsets();
  const user = useCurrentUser();
  const initialNickname = user?.name ?? '';
  const [nickname, setNickname] = useState(initialNickname);
  const status = useNicknameAvailability(nickname);
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageExt, setPickedImageExt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();
  const dialog = useDialog();

  const nicknameDirty = nickname !== initialNickname;
  const imageDirty = !!pickedImageUri;
  const dirty = nicknameDirty || imageDirty;
  const nicknameValid = !nicknameDirty || status.kind === 'ok';
  const canSubmit = dirty && nicknameValid && !submitting;

  const handlePickImage = useCallback(async () => {
    if (submitting) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      console.warn(`${TAG} gallery permission denied canAskAgain=${perm.canAskAgain}`);
      // Permanently denied: OS won't surface the dialog again, so a
      // toast nudge is dead-end. Offer the system-settings shortcut
      // via a confirm dialog instead. canAskAgain === true means the
      // user hit "한 번 거부" — a soft toast is enough.
      if (!perm.canAskAgain) {
        const ok = await dialog.confirm({
          title: '갤러리 권한이 필요해요',
          message: '프로필 사진을 변경하려면 시스템 설정에서 갤러리 접근을 허용해 주세요.',
          confirmText: '설정 열기',
          cancelText: '취소',
        });
        if (ok) void Linking.openSettings();
      } else {
        toast.show({
          kind: 'info',
          message: '갤러리 권한이 거부되어 사진을 가져올 수 없어요.',
        });
      }
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const ext = extOfImageAsset(asset.uri, asset.mimeType);
    console.log(`${TAG} picked avatar ext=${ext}`);
    setPickedImageUri(asset.uri);
    setPickedImageExt(ext);
  }, [submitting, dialog, toast]);

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    console.log(
      `${TAG} profile edit submit nicknameDirty=${nicknameDirty} imageDirty=${imageDirty}`,
    );
    try {
      const patch: { nickname?: string; imageUrl?: string } = {};
      if (nicknameDirty) patch.nickname = nickname;
      if (imageDirty && pickedImageUri && pickedImageExt) {
        const contentType = contentTypeForExt(pickedImageExt);
        const { presignedUrl, fileUrl } = await getPresignedUrl('PROFILES', contentType);
        const upload = await FileSystem.uploadAsync(presignedUrl, pickedImageUri, {
          httpMethod: 'PUT',
          headers: { 'Content-Type': contentType },
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
        });
        if (upload.status < 200 || upload.status >= 300) {
          throw new Error(`Avatar PUT failed: HTTP ${upload.status}`);
        }
        console.log(`${TAG} avatar PUT ok → ${fileUrl}`);
        patch.imageUrl = fileUrl;
      }
      await updateProfile(patch);
      await fetchCurrentUser();
      console.log(`${TAG} profile edit ok`);
      router.back();
    } catch (e) {
      console.warn(`${TAG} profile edit failed`, e);
      alertActionFailed('저장 실패', e);
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, nickname, nicknameDirty, imageDirty, pickedImageUri, pickedImageExt]);

  const handleWithdraw = useCallback(() => {
    if (submitting) return;
    confirmWithdraw({
      onConfirm: async () => {
        console.log(`${TAG} withdraw confirm`);
        try {
          await withdrawAccount();
          // withdrawAccount handles the local cleanup; the session
          // listener clears the SessionUser broadcast and any
          // protected screen drops back to the signed-out state. We
          // dismiss this stack and land on the home tab so the user
          // sees the unauthenticated UI immediately.
          router.dismissAll();
          router.replace('/(tabs)');
        } catch (e) {
          console.warn(`${TAG} withdraw failed`, e);
          alertActionFailed('회원 탈퇴 실패', e);
        }
      },
    });
  }, [submitting]);

  const avatarTone = useMemo(
    () => (user ? toneForId(user.id) : 'mono'),
    [user],
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.topBar}>
        <RoundIconButton
          icon="chevron-left"
          iconSize={20}
          onPress={() => router.back()}
          accessibilityLabel="뒤로"
        />
        <Text style={styles.topTitle}>프로필 편집</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: Spacing.five, gap: Spacing.six }}>
        <View style={styles.avatarRow}>
          <Pressable onPress={handlePickImage} style={[styles.avatar, { backgroundColor: TonePairs[avatarTone][0] }]}>
            {pickedImageUri ? (
              <ExpoImage source={pickedImageUri} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : user?.avatarUrl ? (
              <ExpoImage source={user.avatarUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <Text style={styles.avatarInitial}>{(user?.name ?? '·').trim().charAt(0) || '·'}</Text>
            )}
          </Pressable>
          <Pressable onPress={handlePickImage}>
            <Text style={styles.changeImage}>사진 변경</Text>
          </Pressable>
        </View>

        <View style={{ gap: Spacing.two }}>
          <Text style={styles.fieldLabel}>닉네임</Text>
          <NicknameField
            value={nickname}
            onChangeText={setNickname}
            status={nicknameDirty ? status : { kind: 'idle' }}
          />
        </View>

        <Pressable
          onPress={handleWithdraw}
          disabled={submitting}
          style={styles.withdrawRow}>
          <Text style={styles.withdrawText}>회원 탈퇴</Text>
        </Pressable>
      </ScrollView>

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.three }}>
        <Pressable
          style={[styles.submit, !canSubmit && { opacity: 0.5 }]}
          disabled={!canSubmit}
          onPress={handleSubmit}>
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>저장</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ThemeA.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  avatarRow: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 36,
    color: ThemeA.ink,
    fontWeight: '500',
  },
  changeImage: {
    color: ThemeA.ink2,
    fontSize: 13,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 13,
    color: ThemeA.ink2,
    fontWeight: '600',
  },
  submit: {
    paddingVertical: 14,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.ink,
    alignItems: 'center',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  withdrawRow: {
    alignSelf: 'center',
    marginTop: Spacing.eight,
  },
  withdrawText: {
    fontSize: 13,
    color: ThemeA.muted,
    textDecorationLine: 'underline',
  },
});
