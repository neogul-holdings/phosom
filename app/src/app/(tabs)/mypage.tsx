import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alertActionFailed, confirmDelete } from '@/lib/dialogs';
import { deletePreset } from '@/lib/preset';
import {
  deleteAsset,
  deleteFrame,
  OfflineBanner,
  useCurrentUser,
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
import { useMyPageGrids } from '@/components/mypage/useMyPageGrids';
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
  const online = useOnlineStatus();
  const [tab, setTab] = useState<MypageTabId>(
    isMypageTabId(params.tab) ? params.tab : 'frames',
  );

  useEffect(() => {
    if (isMypageTabId(params.tab)) setTab(params.tab);
  }, [params.tab]);

  // queryKey에 user.id를 임베드해 계정 전환 시 list가 자동 reset 된다.
  const userKey = user?.id ?? 'none';
  const grids = useMyPageGrids({ userKey, enabled: !!user && online, activeTab: tab });

  const { localFrames, reloadLocalFrames, setLocalFrames } = useMyPageData({
    enabled: !!user && online,
    myFramesRefresh: grids.mine.refresh,
    likedFramesRefresh: grids.liked.refresh,
    myAssetsRefresh: grids.assets.refresh,
    myPhotosRefresh: grids.photos.refresh,
  });

  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const photoActions = usePhotoActions({
    mutatePhotos: grids.photos.mutate,
    setPreviewPhoto,
  });

  const confirmDeleteMyFrame = (frame: Frame) => {
    confirmDelete({
      name: frame.name,
      onDelete: async () => {
        grids.mine.mutate((prev) => prev.filter((f) => f.id !== frame.id));
        console.log(
          `[phosom:frames] mypage delete serverId=${frame.serverId} shareId=${frame.id}`,
        );
        try {
          await deleteFrame(frame.serverId);
        } catch (e) {
          console.warn('[phosom:frames] mypage delete failed', e);
          alertActionFailed('삭제 실패', e);
          grids.mine.refresh();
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
        grids.assets.mutate((prev) => prev.filter((a) => a.id !== asset.id));
        console.log(`${TAG} delete sticker id=${asset.id} title="${asset.title}"`);
        try {
          await deleteAsset(asset.id);
          console.log(`${TAG} delete sticker ok id=${asset.id}`);
        } catch (e) {
          console.warn(`${TAG} delete sticker failed id=${asset.id}`, e);
          alertActionFailed('삭제 실패', e);
          grids.assets.refresh();
        }
      },
    });
  };

  const totalFrameCount = grids.mine.items.length + localFrames.length;

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: ThemeA.bg }}
        contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
        showsVerticalScrollIndicator={false}
        onScroll={grids.onScroll}
        scrollEventThrottle={64}
        refreshControl={
          <RefreshControl
            refreshing={grids.activeGrid.refreshing}
            onRefresh={grids.activeGrid.refresh}
          />
        }>
        <MypageHeader user={user} online={online} />

        {!online && <OfflineBanner message="오프라인이라 게시한 프레임은 잠시 숨겼어요." />}

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <ProfileCard
            user={user}
            frameCount={totalFrameCount}
            likedCount={grids.liked.items.length}
            photoCount={grids.photos.items.length}
          />
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <StatsRow
            frameCount={totalFrameCount}
            likedCount={grids.liked.items.length}
            photoCount={grids.photos.items.length}
          />
        </View>

        <MypageTabs active={tab} onChange={setTab} />

        <View style={styles.grid}>
          {tab === 'frames' && (
            <FramesTab
              items={grids.mine.items}
              onOpen={(f) =>
                openFrameDetail({ presetId: f.id, likedByMe: grids.resolveMineLikedSeed(f) })
              }
              onLongPress={confirmDeleteMyFrame}
              initialLoading={grids.mine.initialLoading}
              loadingMore={grids.mine.loadingMore}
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
              items={grids.assets.items}
              onOpen={(a) =>
                openAssetDetail({ assetId: a.id, likedByMe: a.likedByMe })
              }
              onLongPress={confirmDeleteMyAsset}
              initialLoading={grids.assets.initialLoading}
              loadingMore={grids.assets.loadingMore}
            />
          )}
          {tab === 'photos' && (
            <PhotosTab
              items={grids.photos.items}
              onOpen={setPreviewPhoto}
              initialLoading={grids.photos.initialLoading}
              loadingMore={grids.photos.loadingMore}
            />
          )}
          {tab === 'likes' && (
            <LikesTab
              items={grids.liked.items}
              onOpen={(f) => openFrameDetail({ presetId: f.id, likedByMe: true })}
              initialLoading={grids.liked.initialLoading}
              loadingMore={grids.liked.loadingMore}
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
