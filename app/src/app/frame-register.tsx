import { Image as ExpoImage } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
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

import { CategoryChipField, CategoryHint } from '@/components/CategoryChipField';
import { useDialog } from '@/components/dialog/DialogProvider';
import {
  RegisterVisibility,
  VisibilitySelector,
} from '@/components/frame-detail/VisibilitySelector';
import { Icon } from '@/components/Icon';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { FRAME_CATEGORIES, toggleSingleSelect } from '@/lib/categories';
import { alertActionFailed } from '@/lib/dialogs';
import { deleteDraft } from '@/lib/drafts';
import { EditorSession } from '@/lib/editorSession';
import { getCanvasOp } from '@/lib/operations';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';
import { pickThumbnailFromGallery } from '@/lib/pickThumbnail';
import { packPreset } from '@/lib/preset';

export default function FrameRegister() {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const session = EditorSession.get();
  const [name, setName] = useState(session?.preset.meta.name ?? '');
  const [desc, setDesc] = useState(session?.preset.meta.description ?? '');
  const [thumbnailUri, setThumbnailUri] = useState(session?.thumbnailUri ?? '');
  const defaultThumb = session?.thumbnailUri ?? '';
  const [busy, setBusy] = useState(false);
  // 안전 기본값: 신규 사용자가 무심코 등록해 의도치 않게 공개 피드에
  // 노출되는 사고를 줄이기 위해 PUBLIC 대신 LINK_ONLY로 시작. 검색·
  // 추천에는 노출되지 않지만 본인이 공유한 링크는 그대로 동작하므로,
  // 실제 공개 의도가 있는 사용자는 selector에서 PUBLIC을 명시적으로
  // 선택할 수 있다. selector는 4-way (PUBLIC / LINK_ONLY / PRIVATE
  // / LOCAL_ONLY) — LOCAL_ONLY는 서버에 올리지 않는 옵션.
  const [visibility, setVisibility] = useState<RegisterVisibility>('LINK_ONLY');
  // 선택된 카테고리 id 목록. 서버 POST /frames의 categoryIds에 그대로
  // 실린다. 빈 배열이면 카테고리 없이 등록 — 백엔드가 빈 List를
  // 허용하므로 \"선택\"으로 둔다.
  const [categoryIds, setCategoryIds] = useState<number[]>([]);

  const pickThumbnail = async () => {
    const uri = await pickThumbnailFromGallery();
    if (uri) setThumbnailUri(uri);
  };

  useEffect(() => {
    if (!session) router.back();
  }, []);

  if (!session) return null;

  const register = async () => {
    if (!name.trim() || busy) return;

    if (!thumbnailUri) {
      void dialog.alert({ title: '썸네일이 없어요', message: '썸네일 이미지를 먼저 선택해 주세요.' });
      return;
    }

    const canvas = getCanvasOp(session.preset);
    if (!canvas) {
      void dialog.alert({ title: '저장 실패', message: '프레임 크기를 확인할 수 없어요.' });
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
      // Save locally first; frame-detail handles the upload prompt so
      // users who decide "나중에" still keep a usable on-device copy.
      await packPreset({
        preset,
        thumbnailUri,
      });
      // The draft was an autosaved mirror of this preset.meta.id; now
      // that the canonical archive is on disk, drop the draft so it
      // does not show up in the create-tab resume list.
      await deleteDraft(preset.meta.id).catch((err) => {
        console.warn('[phosom:frames] register: deleteDraft failed', preset.meta.id, err);
      });
      EditorSession.clear();
      // Rebuild the back stack so 뒤로가기 from frame-detail lands on
      // 마이페이지 → 내 프레임 instead of the editor we just left.
      // dismissAll() pops create-layout/editor/frame-register, then we
      // switch the tab to mypage(frames) and push the detail on top.
      console.log(
        `[phosom:frames] register saved presetId=${preset.meta.id} visibility=${visibility}`,
      );
      router.dismissAll();
      router.replace({ pathname: '/(tabs)/mypage', params: { tab: 'frames' } });
      // LOCAL_ONLY: 사용자가 명시적으로 미등록을 골랐으므로 업로드
      // 프롬프트 없이 로컬 frame-detail로 이동.
      // 그 외: 사용자가 이미 visibility를 골랐으므로 즉시 게시(autoUpload).
      // openFrameDetail이 categoryIds 직렬화 + autoUpload 파람 빌드를
      // 모두 담당하므로 호출부는 의도만 표현한다.
      const wantsAutoUpload = visibility !== 'LOCAL_ONLY';
      openFrameDetail({
        presetId: preset.meta.id,
        autoUpload: wantsAutoUpload,
        visibility: wantsAutoUpload ? visibility : undefined,
        categoryIds: wantsAutoUpload ? categoryIds : undefined,
      });
    } catch (e) {
      console.warn('register failed', e);
      alertActionFailed('저장 실패', e);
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
          <RoundIconButton icon="close" iconSize={18} onPress={() => router.back()} />
          <Text style={styles.title}>프레임 등록</Text>
          <View style={{ width: 38 }} />
        </View>

        <ScrollView
          contentContainerStyle={{
            padding: Spacing.five,
            // Clear the home indicator / gesture bar so the save button at
            // the end of the content isn't overlapped — see S14P31F201-428.
            paddingBottom: Spacing.five + insets.bottom,
            gap: 20,
          }}
          keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Pressable onPress={pickThumbnail}>
              {thumbnailUri ? (
                <ExpoImage
                  source={{ uri: thumbnailUri }}
                  style={{ width: 200, height: 200, borderRadius: Radii.xl }}
                  contentFit="contain"
                />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Icon name="image" size={36} color={ThemeA.muted} />
                </View>
              )}
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={pickThumbnail} style={styles.thumbAction}>
                <Icon name="image" size={13} color={ThemeA.ink} />
                <Text style={styles.thumbActionText}>이미지 선택</Text>
              </Pressable>
              {defaultThumb && thumbnailUri !== defaultThumb && (
                <Pressable
                  onPress={() => setThumbnailUri(defaultThumb)}
                  style={styles.thumbAction}>
                  <Icon name="rotate" size={13} color={ThemeA.ink} />
                  <Text style={styles.thumbActionText}>기본 썸네일</Text>
                </Pressable>
              )}
            </View>
          </View>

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

          <View style={{ gap: 8 }}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>카테고리 (선택)</Text>
              <CategoryHint />
            </View>
            <CategoryChipField
              categories={FRAME_CATEGORIES}
              selectedIds={categoryIds}
              onToggle={(id) => setCategoryIds((prev) => toggleSingleSelect(prev, id))}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={styles.label}>공개 범위</Text>
            <VisibilitySelector
              value={visibility}
              onChange={setVisibility}
              disabled={busy}
              includeLocalOnly
            />
          </View>

          <Pressable
            onPress={register}
            disabled={busy || !name.trim()}
            style={[styles.registerBtn, { opacity: busy || !name.trim() ? 0.5 : 1 }]}>
            <Text style={styles.registerBtnText}>{busy ? '저장 중…' : '저장하기'}</Text>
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
  thumbPlaceholder: {
    width: 200,
    height: 200,
    borderRadius: Radii.xl,
    backgroundColor: ThemeA.bg2,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: ThemeA.line,
    backgroundColor: ThemeA.card,
  },
  thumbActionText: { fontSize: 12, color: ThemeA.ink, fontWeight: '600' },
  label: { fontSize: 12, color: ThemeA.ink2, fontWeight: '600' },
  labelRow: { flexDirection: 'row', alignItems: 'center' },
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
