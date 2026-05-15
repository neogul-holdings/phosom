// 스티커 상세 화면.
//
// 진입: 탐색의 스티커 grid card · 마이페이지의 내 스티커 grid · (추후)
// 좋아요 한 스티커 grid. openAssetDetail 헬퍼가 단일 진입점.
//
// 화면 셸은 frame-detail과 동일한 컴포넌트 묶음(FrameDetailHeader /
// FrameThumbnailCard / FrameDetailMeta / VisibilitySelector)을 재사용해
// 두 상세 화면의 디자인을 통일했다. 스티커 고유 사정에 맞춰 prop만
// 다르게 호출한다 — 썸네일은 정사각 contain, visibility는 LINK_ONLY 제외,
// 삭제 버튼은 헤더에 옵셔널 trash로(스티커는 별도 액션 카드가 없다).

import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FrameDetailActions } from '@/components/frame-detail/FrameDetailActions';
import { FrameDetailHeader } from '@/components/frame-detail/FrameDetailHeader';
import { FrameDetailMeta } from '@/components/frame-detail/FrameDetailMeta';
import { FrameThumbnailCard } from '@/components/frame-detail/FrameThumbnailCard';
import { VisibilitySelector } from '@/components/frame-detail/VisibilitySelector';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { emitDeleteChange } from '@/lib/deleteBus';
import { alertActionFailed, confirmDeleteFrame, promptLogin } from '@/lib/dialogs';
import { emitLikeChange } from '@/lib/likeBus';
import { getToastController } from '@/lib/toastController';
import { goBackOrHome } from '@/lib/navigation';
import {
  deleteAsset,
  getAsset,
  isSignedIn,
  likeAsset,
  unlikeAsset,
  updateAsset,
  useCurrentUser,
  useOnlineStatus,
  type AssetDetail,
  type AssetVisibility,
  type FrameVisibility,
  type UpdateAssetInput,
} from '@/online';

const TAG = '[phosom:asset-detail]';

// 백엔드 createdAt이 ISO 8601 → frame-detail의 updatedDate와 같은
// "YYYY-MM-DD" 문자열로 정규화. FrameDetailMeta가 "{date} 수정" 형태로
// 렌더하므로 형식이 다르면 두 화면이 어긋난다.
function formatUpdatedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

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
  const [deleting, setDeleting] = useState(false);
  const [visibilityPending, setVisibilityPending] = useState(false);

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
      // 탐색/마이페이지의 asset listing 캐시도 같이 갱신되도록 broadcast.
      emitLikeChange({ kind: 'asset', id: asset.id, liked: next });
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
          // 다른 화면(마이페이지·탐색)의 grid가 이 asset을 들고 있으면
          // 인메모리에서 제거되도록 broadcast.
          emitDeleteChange({ kind: 'asset', id: asset.id });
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

  // VisibilitySelector의 onChange 시그니처는 FrameVisibility지만
  // excludeLinkOnly로 LINK_ONLY 세그먼트가 렌더 안 됨 → 런타임에는
  // PUBLIC/PRIVATE만 들어온다. 타입 가드를 한 번 더 두어 캐스팅.
  const handleVisibilityChange = useCallback(
    async (next: FrameVisibility) => {
      if (!asset || visibilityPending) return;
      if (next === 'LINK_ONLY') return;
      const prev = asset.isPublic;
      const target = next as AssetVisibility;
      if (target === prev) return;
      console.log(`${TAG} visibility ${prev} → ${target} id=${asset.id}`);
      setVisibilityPending(true);
      setAsset({ ...asset, isPublic: target });
      // 백엔드는 PATCH 시 isPublic=PUBLIC을 본 시점에 title의 비어있음
      // 여부를 검증한다("공개 에셋은 이름이 필요합니다"). PATCH 바디에서
      // 빠진 필드를 서버가 기존 값으로 메우지 않으므로, 부분 patch라도
      // 기존 title을 같이 실어 보내야 검증을 통과한다. PRIVATE 전환에는
      // 검증이 없지만 동일하게 보내도 동작이 같아 분기를 두지 않는다.
      const patch: UpdateAssetInput = { isPublic: target };
      if (asset.title) patch.title = asset.title;
      try {
        await updateAsset(asset.id, patch);
        console.log(`${TAG} visibility ok id=${asset.id} isPublic=${target}`);
      } catch (e) {
        console.warn(`${TAG} visibility failed id=${asset.id}`, e);
        setAsset((cur) => (cur ? { ...cur, isPublic: prev } : cur));
        alertActionFailed('공개 범위 변경 실패', e);
      } finally {
        setVisibilityPending(false);
      }
    },
    [asset, visibilityPending],
  );

  const isOwner =
    !!user && !!asset && String(user.id) === String(asset.creator.id);

  // Share는 공개 스티커만 — 비공개는 링크가 의미 없음. frame-detail의
  // canShare 규칙과 동일 패턴.
  const canShare = !!asset && asset.isPublic !== 'PRIVATE';
  const handleShare = useCallback(async () => {
    if (!asset) return;
    const url = `https://phosom.me/assets/${asset.id}`;
    const title = asset.title || '스티커';
    const message = `"${title}" 스티커를 공유했어요.\n${url}`;
    console.log(`[phosom:share] open shareSheet assetId=${asset.id}`);
    try {
      await Share.share({ message, url });
    } catch (e) {
      console.warn('[phosom:share] share failed', e);
    }
  }, [asset]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
        <PlaceholderHeader />
        <View style={styles.placeholderBody}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      </View>
    );
  }

  if (error || !asset) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
        <PlaceholderHeader />
        <View style={styles.placeholderBody}>
          <Text style={styles.placeholderError}>
            {error ?? '스티커 정보를 불러올 수 없어요.'}
          </Text>
        </View>
      </View>
    );
  }

  const title = asset.title || '스티커';
  const updatedDate = formatUpdatedDate(asset.createdAt);

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
      <FrameDetailHeader
        title={title}
        liked={likedByMe}
        onToggleLike={handleToggleLike}
        onShare={canShare ? handleShare : undefined}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <FrameThumbnailCard
          thumbnailUri={asset.imageUrl}
          aspectRatio={1}
          showDownloadedBadge={false}
          canEditThumbnail={false}
          updatingThumbnail={false}
          onEditThumbnail={() => {}}
          contentFit="contain"
        />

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

        <FrameDetailMeta
          name={title}
          author={`@${asset.creator.nickname}`}
          description={asset.description ?? ''}
          updatedDate={updatedDate}
          online={online}
          serverFrame={null}
          showOfflineBanner
        />

        {isOwner && (
          <View style={styles.visibilitySection}>
            <Text style={styles.visibilityLabel}>공개 범위</Text>
            <VisibilitySelector
              value={asset.isPublic}
              onChange={handleVisibilityChange}
              disabled={visibilityPending}
              excludeLinkOnly
            />
          </View>
        )}

        {isOwner && (
          <FrameDetailActions
            onDelete={handleDelete}
            canDelete
            deleting={deleting}
            deleteLabel="이 스티커 삭제"
          />
        )}
      </ScrollView>
    </View>
  );
}

// Minimal header used during loading / error states. Renders only the
// back button so the user always has a way out — the full header
// requires data we don't yet have. Mirrors frame-detail's placeholder.
function PlaceholderHeader() {
  return (
    <View style={styles.placeholderHeader}>
      <RoundIconButton icon="chevron-left" onPress={goBackOrHome} iconSize={18} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholderHeader: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
  placeholderBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  placeholderError: {
    color: ThemeA.danger,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
  tagRow: {
    paddingHorizontal: Spacing.five,
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.bg2,
  },
  tagText: { fontSize: 11, color: ThemeA.ink2, fontWeight: '700' },
  visibilitySection: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    gap: 8,
  },
  visibilityLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeA.ink2,
  },
});
