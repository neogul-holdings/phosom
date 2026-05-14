// 스티커 상세 화면.
//
// 진입: 탐색의 스티커 grid card · 마이페이지의 내 스티커 grid · (추후)
// 좋아요 한 스티커 grid. openAssetDetail 헬퍼가 단일 진입점.
//
// frame-detail과 달리 단순 표시 + 좋아요만 — 다운로드/업로드/공개 변경
// 같은 워크플로가 없어 hook 사슬을 빼고 한 파일에 모든 viewmodel을
// 인라인으로 둔다. 본인 소유 스티커는 헤더에 삭제 버튼이 뜬다.

import { router, useLocalSearchParams } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { alertActionFailed, confirmDeleteFrame, promptLogin } from '@/lib/dialogs';
import { getToastController } from '@/lib/toastController';
import { goBackOrHome } from '@/lib/navigation';
import {
  deleteAsset,
  getAsset,
  isSignedIn,
  likeAsset,
  unlikeAsset,
  useCurrentUser,
  useOnlineStatus,
  type AssetDetail,
} from '@/online';

const TAG = '[phosom:asset-detail]';

export default function AssetDetailScreen() {
  const insets = useSafeAreaInsets();
  const { assetId, liked } = useLocalSearchParams<{
    assetId?: string;
    /** "1"/"0" — likedByMe seed from the navigating list tile. Detail
       endpoint doesn't include isLiked so this gives a stable initial
       fill state. */
    liked?: string;
  }>();
  const likedSeed = liked === '1' ? true : liked === '0' ? false : null;
  const user = useCurrentUser();
  const online = useOnlineStatus();

  const [asset, setAsset] = useState<AssetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [likedByMe, setLikedByMe] = useState<boolean>(likedSeed === true);
  // Detail endpoint doesn't carry likeCount today, so the screen shows
  // an outlined/filled heart only. If the backend starts echoing the
  // count we can layer a number under the heart here.
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!assetId) {
      setError('스티커 정보를 찾을 수 없어요.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    console.log(`${TAG} mount id=${assetId} likedSeed=${likedSeed ?? '?'}`);
    setLoading(true);
    setError(null);
    getAsset(assetId)
      .then((res) => {
        if (cancelled) return;
        console.log(
          `${TAG} fetch ok id=${assetId} title="${res.title}" categories=${res.categories.length} isPublic=${res.isPublic}`,
        );
        setAsset(res);
        setLoading(false);
      })
      .catch((e: any) => {
        if (cancelled) return;
        console.warn(`${TAG} fetch failed id=${assetId}`, e);
        const status = e?.status ?? e?.response?.status;
        if (status === 403) {
          setError('접근 권한이 없는 비공개 스티커예요.');
        } else if (status === 404) {
          setError('스티커를 찾을 수 없어요.');
        } else {
          setError('스티커 정보를 불러올 수 없어요.');
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [assetId, likedSeed]);

  const handleToggleLike = useCallback(async () => {
    if (!asset) return;
    if (!online) {
      getToastController().show({
        kind: 'info',
        message: '오프라인이라 좋아요는 잠시 쉬어가요.',
      });
      return;
    }
    if (!(await isSignedIn())) {
      promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
      return;
    }
    const wasLiked = likedByMe;
    const next = !wasLiked;
    console.log(
      `${TAG} like toggle id=${asset.id} → ${next ? 'like' : 'unlike'}`,
    );
    setLikedByMe(next);
    try {
      if (next) await likeAsset(asset.id);
      else await unlikeAsset(asset.id);
      console.log(`${TAG} like ok id=${asset.id} liked=${next}`);
    } catch (e) {
      console.warn(`${TAG} like failed id=${asset.id}`, e);
      setLikedByMe(wasLiked);
      alertActionFailed('좋아요 실패', e);
    }
  }, [asset, likedByMe, online]);

  const handleDelete = useCallback(() => {
    if (!asset) return;
    confirmDeleteFrame({
      name: '스티커',
      onDelete: async () => {
        if (deleting) return;
        console.log(`${TAG} delete start id=${asset.id}`);
        setDeleting(true);
        try {
          await deleteAsset(asset.id);
          console.log(`${TAG} delete ok id=${asset.id}`);
          getToastController().show({
            kind: 'success',
            message: '스티커를 삭제했어요.',
          });
          goBackOrHome();
        } catch (e) {
          console.warn(`${TAG} delete failed id=${asset.id}`, e);
          alertActionFailed('삭제 실패', e);
        } finally {
          setDeleting(false);
        }
      },
    });
  }, [asset, deleting]);

  const handleTagPress = useCallback((name: string) => {
    console.log(`${TAG} tag chip pressed name="${name}" → /(tabs)/explore`);
    router.push({
      pathname: '/(tabs)/explore',
      params: { tab: 'assets', filter: name },
    });
  }, []);

  const isOwner =
    !!user && !!asset && String(user.id) === String(asset.creator.id);

  if (loading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerRow}>
          <RoundIconButton icon="chevron-left" onPress={goBackOrHome} />
          <View style={{ flex: 1 }} />
        </View>
        <View style={styles.center}>
          <ActivityIndicator color={ThemeA.muted} />
        </View>
      </View>
    );
  }

  if (error || !asset) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerRow}>
          <RoundIconButton icon="chevron-left" onPress={goBackOrHome} />
          <View style={{ flex: 1 }} />
        </View>
        <View style={styles.center}>
          <Text style={styles.errText}>{error ?? '스티커 정보를 불러올 수 없어요.'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <View style={styles.headerRow}>
        <RoundIconButton icon="chevron-left" onPress={goBackOrHome} />
        <View style={{ flex: 1 }} />
        {isOwner && (
          <RoundIconButton
            icon="trash"
            onPress={deleting ? undefined : handleDelete}
          />
        )}
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: Spacing.five,
          paddingBottom: insets.bottom + 80,
          gap: 16,
        }}>
        <View style={styles.imageBox}>
          <ExpoImage
            source={{ uri: asset.imageUrl }}
            style={styles.image}
            contentFit="contain"
          />
        </View>

        <View style={styles.metaCard}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              {asset.categories.length > 0 && (
                <View style={styles.tagRow}>
                  {asset.categories.map((cat) => (
                    <Pressable
                      key={cat.id}
                      onPress={() => handleTagPress(cat.name)}
                      style={styles.tagChip}>
                      <Text style={styles.tagText}>#{cat.name}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <Text style={styles.title}>{asset.title}</Text>
              <Text style={styles.author}>@{asset.creator.nickname}</Text>
            </View>
            <Pressable
              onPress={handleToggleLike}
              style={[styles.likeBtn, likedByMe && styles.likeBtnActive]}>
              <Icon
                name={likedByMe ? 'heart-fill' : 'heart'}
                size={20}
                color={likedByMe ? ThemeA.accent : ThemeA.ink2}
              />
            </Pressable>
          </View>

          {!!asset.description && (
            <Text style={styles.description}>{asset.description}</Text>
          )}

          <View style={styles.row}>
            <Text style={styles.metaLabel}>공개 범위</Text>
            <Text style={styles.metaValue}>
              {asset.isPublic === 'PRIVATE' ? '비공개' : '전체 공개'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ThemeA.bg },
  headerRow: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.five },
  errText: { fontSize: 14, color: ThemeA.muted, fontWeight: '500' },
  imageBox: {
    alignSelf: 'center',
    width: '85%',
    aspectRatio: 1,
    borderRadius: Radii.xxl,
    backgroundColor: ThemeA.card,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  metaCard: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xl,
    padding: Spacing.five,
    gap: 12,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  titleRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tagRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.bg2,
  },
  tagText: { fontSize: 11, color: ThemeA.ink2, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '800', color: ThemeA.ink, lineHeight: 24 },
  author: { fontSize: 12, color: ThemeA.muted, fontWeight: '600', marginTop: 4 },
  likeBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ThemeA.bg2,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  likeBtnActive: {
    backgroundColor: ThemeA.peach,
    borderColor: ThemeA.accent,
  },
  description: { fontSize: 13, color: ThemeA.ink2, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaLabel: { fontSize: 12, color: ThemeA.muted, fontWeight: '600' },
  metaValue: { fontSize: 12, color: ThemeA.ink, fontWeight: '700' },
});
