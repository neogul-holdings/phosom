import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { deletePreset } from '@/lib/preset';
import {
  deleteFrame,
  listMyFrames,
  listMyLikedFrames,
  OfflineBanner,
  useCurrentUser,
  useInfiniteFrameQuery,
  useOnlineStatus,
  type Frame,
} from '@/online';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { FramesTab } from '@/components/mypage/FramesTab';
import { LikesTab } from '@/components/mypage/LikesTab';
import { MypageHeader } from '@/components/mypage/MypageHeader';
import { MypageTabs, isMypageTabId, type MypageTabId } from '@/components/mypage/MypageTabs';
import { PhotosTab } from '@/components/mypage/PhotosTab';
import { ProfileCard } from '@/components/mypage/ProfileCard';
import { StatsRow } from '@/components/mypage/StatsRow';
import { useMyPageData } from '@/components/mypage/useMyPageData';
import { usePhotoActions } from '@/components/mypage/usePhotoActions';
import { Spacing, ThemeA } from '@/constants/theme';
import type { CapturedPhotoRecord } from '@/lib/capturedPhotos';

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
  const myFrames = myFramesState.items;
  const likedFrames = likedFramesState.items;
  const {
    localFrames,
    photos,
    reloadLocalFrames,
    setPhotos,
    setLocalFrames,
  } = useMyPageData({
    enabled: !!user && online,
    myFramesRefresh: myFramesState.refresh,
    likedFramesRefresh: likedFramesState.refresh,
  });
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const photoActions = usePhotoActions({ setPhotos, setPreviewPhoto });

  const openFrameDetail = (presetId: string, likedByMe?: boolean | null) => {
    const params: Record<string, string> = { presetId };
    if (likedByMe === true || likedByMe === false) {
      params.liked = likedByMe ? '1' : '0';
    }
    router.push({ pathname: '/frame-detail', params });
  };

  const confirmDeleteMyFrame = (frame: Frame) => {
    confirmDeleteFrame({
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
    confirmDeleteFrame({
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
              myFrames={myFrames}
              localFrames={localFrames}
              onOpenServer={(f) => openFrameDetail(f.id)}
              onOpenLocal={(f) => openFrameDetail(f.presetId)}
              onLongPressServer={confirmDeleteMyFrame}
              onLongPressLocal={confirmDeleteLocalFrame}
            />
          )}
          {tab === 'photos' && <PhotosTab photos={photos} onPress={setPreviewPhoto} />}
          {tab === 'likes' && (
            <LikesTab
              likedFrames={likedFrames}
              onPress={(f) => openFrameDetail(f.id, true)}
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

const styles = StyleSheet.create({
  grid: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
