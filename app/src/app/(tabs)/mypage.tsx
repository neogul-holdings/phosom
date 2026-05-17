import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alertActionFailed, confirmDelete } from '@/lib/dialogs';
import { entityBus } from '@/lib/entityBus';
import { deletePreset } from '@/lib/preset';
import {
  deleteAsset,
  deleteFrame,
  listMyAssets,
  listMyFrames,
  listMyLikedFrames,
  OfflineBanner,
  useCurrentUser,
  useInfiniteAssetQuery,
  useInfiniteFrameQuery,
  useOnlineStatus,
  type AssetItem,
  type Frame,
} from '@/online';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { MediaCard } from '@/components/media/MediaCard';
import { FramesTab } from '@/components/mypage/FramesTab';
import { LikesTab } from '@/components/mypage/LikesTab';
import { MypageHeader } from '@/components/mypage/MypageHeader';
import { MypageTabs, isMypageTabId, type MypageTabId } from '@/components/mypage/MypageTabs';
import { PhotosTab } from '@/components/mypage/PhotosTab';
import { ProfileCard } from '@/components/mypage/ProfileCard';
import { StatsRow } from '@/components/mypage/StatsRow';
import { StickersTab } from '@/components/mypage/StickersTab';
import { useMyPageData } from '@/components/mypage/useMyPageData';
import { useMyPhotos } from '@/components/mypage/useMyPhotos';
import { usePhotoActions } from '@/components/mypage/usePhotoActions';
import { Spacing, ThemeA } from '@/constants/theme';
import type { CapturedPhotoRecord } from '@/lib/capturedPhotos';
import { openAssetDetail } from '@/lib/navigation/openAssetDetail';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

const TAG = '[phosom:mypage]';

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: MypageTabId }>();
  const user = useCurrentUser();
  const [tab, setTab] = useState<MypageTabId>(
    isMypageTabId(params.tab) ? params.tab : 'frames',
  );

  useEffect(() => {
    if (isMypageTabId(params.tab)) setTab(params.tab);
  }, [params.tab]);
  const online = useOnlineStatus();
  // queryKey embeds user.id so switching accounts re-keys the list and
  // wipes the previous user's frames instead of briefly showing them
  // while the next fetch is in flight.
  const userKey = user?.id ?? 'none';
  const myFramesState = useInfiniteFrameQuery({
    queryKey: `mine:${userKey}`,
    fetcher: ({ page, size }) => listMyFrames({ page, size }),
    enabled: !!user && online,
    pageSize: 20,
  });
  const likedFramesState = useInfiniteFrameQuery({
    queryKey: `liked:${userKey}`,
    fetcher: ({ page, size }) => listMyLikedFrames({ page, size }),
    enabled: !!user && online,
    pageSize: 20,
  });
  // Mine-assets infinite query. Enabled only while signed in + online
  // so anonymous/offline mypage doesn't fire /users/me/assets.
  const myAssetsState = useInfiniteAssetQuery({
    queryKey: `mine-assets:${userKey}`,
    fetcher: ({ page, size }) => listMyAssets({ page, size }),
    enabled: !!user && online,
    pageSize: 20,
  });
  const myFrames = myFramesState.items;
  const likedFrames = likedFramesState.items;
  const myAssets = myAssetsState.items;

  // mine 탭 카드의 likedByMe 시드 보강. /users/me/frames 응답의
  // isLiked가 본인이 만든 frame에 대해 항상 정확히 채워지지 않는
  // 백엔드 응답 케이스가 있어, 같은 화면이 들고 있는 likedFrames
  // listing을 교차 참조해 seed를 보정한다 (likedFrames는 정확).
  // entityBus가 like 토글마다 두 listing의 likedByMe를 동기화하므로
  // 화면 안에서 만든 좋아요·취소도 즉시 반영된다.
  const likedFrameIdSet = useMemo(
    () => new Set(likedFrames.map((f) => f.id)),
    [likedFrames],
  );
  const resolveMineLikedSeed = useCallback(
    (f: Frame): boolean | null | undefined => {
      if (f.likedByMe === true) return true;
      if (likedFrameIdSet.has(f.id)) return true;
      return f.likedByMe;
    },
    [likedFrameIdSet],
  );

  // frame-detail 같은 다른 화면에서 좋아요 토글이 일어났을 때, usePagedInfiniteQuery의
  // generic listener는 likedByMe 플래그만 flip한다. 좋아요 탭은 "내가 좋아요한
  // frame만" 보여주는 listing이라 unlike된 카드는 list에서 즉시 제거되어야
  // UI가 일관된다 — focus refresh를 기다리지 않고 entityBus를 직접 구독해
  // 좋아요 해제 이벤트면 likedFrames에서 빼고, 새로 좋아요한 frame은 다음 focus
  // 시 refresh로 채워진다.
  useEffect(() => {
    return entityBus.subscribe((e) => {
      if (e.entity !== 'frame' || e.type !== 'like' || e.liked) return;
      likedFramesState.mutate((prev) => prev.filter((f) => f.id !== e.id));
    });
  }, [likedFramesState]);
  const myPhotosState = useMyPhotos({ enabled: !!user && online });
  const photos = myPhotosState.items;
  const {
    localFrames,
    reloadLocalFrames,
    setLocalFrames,
  } = useMyPageData({
    enabled: !!user && online,
    myFramesRefresh: myFramesState.refresh,
    likedFramesRefresh: likedFramesState.refresh,
    myAssetsRefresh: myAssetsState.refresh,
    myPhotosRefresh: myPhotosState.refresh,
  });
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const photoActions = usePhotoActions({ mutatePhotos: myPhotosState.mutate, setPreviewPhoto });

  const confirmDeleteMyFrame = (frame: Frame) => {
    confirmDelete({
      name: frame.name,
      onDelete: async () => {
        // Optimistic drop — if the server rejects we refresh to restore.
        // The list keeps id (= shareId) as its dedup key; the DELETE
        // endpoint takes the numeric Long PK (frame.serverId).
        myFramesState.mutate((prev) => prev.filter((f) => f.id !== frame.id));
        console.log(
          `[phosom:frames] mypage delete serverId=${frame.serverId} shareId=${frame.id}`,
        );
        try {
          await deleteFrame(frame.serverId);
        } catch (e) {
          console.warn('[phosom:frames] mypage delete failed', e);
          alertActionFailed('삭제 실패', e);
          myFramesState.refresh();
        }
      },
    });
  };

  const confirmDeleteLocalFrame = (frame: { presetId: string; name: string }) => {
    confirmDelete({
      name: frame.name,
      onDelete: async () => {
        setLocalFrames((prev) => prev.filter((f) => f.presetId !== frame.presetId));
        try {
          await deletePreset(frame.presetId);
        } catch (e) {
          alertActionFailed('삭제 실패', e);
          reloadLocalFrames();
        }
      },
    });
  };

  const confirmDeleteMyAsset = (asset: AssetItem) => {
    confirmDelete({
      name: asset.title || '스티커',
      onDelete: async () => {
        // Optimistic drop, mirror of the frame delete path. /assets/{id}
        // returns 204 on success; refresh on failure to restore.
        myAssetsState.mutate((prev) => prev.filter((a) => a.id !== asset.id));
        console.log(`${TAG} delete sticker id=${asset.id} title="${asset.title}"`);
        try {
          await deleteAsset(asset.id);
          console.log(`${TAG} delete sticker ok id=${asset.id}`);
        } catch (e) {
          console.warn(`${TAG} delete sticker failed id=${asset.id}`, e);
          alertActionFailed('삭제 실패', e);
          myAssetsState.refresh();
        }
      },
    });
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: ThemeA.bg }}
        contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
        showsVerticalScrollIndicator={false}>
        <MypageHeader user={user} online={online} />

        {!online && <OfflineBanner message="오프라인이라 게시한 프레임은 잠시 숨겼어요." />}

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <ProfileCard
            user={user}
            frameCount={(myFrames?.length ?? 0) + localFrames.length}
            likedCount={likedFrames.length}
            photoCount={photos.length}
          />
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <StatsRow
            frameCount={(myFrames?.length ?? 0) + localFrames.length}
            likedCount={likedFrames.length}
            photoCount={photos.length}
          />
        </View>

        <MypageTabs active={tab} onChange={setTab} />

        <View style={styles.grid}>
          {tab === 'frames' && (
            <FramesTab
              items={myFrames ?? []}
              onOpen={(f) =>
                openFrameDetail({ presetId: f.id, likedByMe: resolveMineLikedSeed(f) })
              }
              onLongPress={confirmDeleteMyFrame}
              trailing={localFrames.map((local) => (
                <MediaCard
                  key={`local:${local.presetId}`}
                  style={localFrameSlot.slot}
                  thumbnail={local.thumbnailUri}
                  aspectRatio={3 / 4}
                  variant="overlay"
                  label={{ title: local.name }}
                  onPress={() => openFrameDetail({ presetId: local.presetId })}
                  onLongPress={() => confirmDeleteLocalFrame(local)}
                />
              ))}
            />
          )}
          {tab === 'stickers' && (
            <StickersTab
              items={myAssets}
              onOpen={(a) =>
                openAssetDetail({ assetId: a.id, likedByMe: a.likedByMe })
              }
              onLongPress={confirmDeleteMyAsset}
            />
          )}
          {tab === 'photos' && <PhotosTab items={photos} onOpen={setPreviewPhoto} />}
          {tab === 'likes' && (
            <LikesTab
              items={likedFrames}
              onOpen={(f) => openFrameDetail({ presetId: f.id, likedByMe: true })}
            />
          )}
        </View>
      </ScrollView>
      <PhotoPreviewModal
        photo={previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        onDelete={photoActions.onDelete}
        onBackup={photoActions.onBackup}
      />
    </>
  );
}

const localFrameSlot = StyleSheet.create({
  // FramesTab의 server 카드와 동일한 31% 슬롯 — local preset이 같은
  // 그리드의 trailing 슬롯에 끼어들기 때문에 같은 폭을 유지해야 한다.
  slot: { width: '31%' },
});

const styles = StyleSheet.create({
  grid: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
