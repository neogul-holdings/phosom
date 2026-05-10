import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { deletePreset } from '@/lib/preset';
import {
  backupPhoto,
  deleteFrame,
  deletePhoto as deleteServerPhoto,
  OfflineBanner,
  useCurrentUser,
  useInfiniteMyFrames,
  useOnlineStatus,
  type Frame,
} from '@/online';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { BookmarksTab } from '@/components/mypage/BookmarksTab';
import { FramesTab } from '@/components/mypage/FramesTab';
import { MypageHeader } from '@/components/mypage/MypageHeader';
import { MypageTabs, isMypageTabId, type MypageTabId } from '@/components/mypage/MypageTabs';
import { PhotosTab } from '@/components/mypage/PhotosTab';
import { ProfileCard } from '@/components/mypage/ProfileCard';
import { StatsRow } from '@/components/mypage/StatsRow';
import { useImportPreset } from '@/components/mypage/useImportPreset';
import { useMyPageData } from '@/components/mypage/useMyPageData';
import { Spacing, ThemeA } from '@/constants/theme';
import { CapturedPhotoRecord, deleteCapturedPhoto, markBackedUp } from '@/lib/capturedPhotos';
import { capturedPhotoUri } from '@/lib/paths';

function guessPhotoExt(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : 'png';
}

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: MypageTabId }>();
  const user = useCurrentUser();
  const toast = useToast();
  const [tab, setTab] = useState<MypageTabId>(
    isMypageTabId(params.tab) ? params.tab : 'frames',
  );

  useEffect(() => {
    if (isMypageTabId(params.tab)) setTab(params.tab);
  }, [params.tab]);
  const online = useOnlineStatus();
  const myFramesState = useInfiniteMyFrames({ enabled: !!user && online, pageSize: 20 });
  const myFrames = myFramesState.items;
  const {
    localFrames,
    photos,
    bookmarks,
    reloadLocalFrames,
    setPhotos,
    setLocalFrames,
  } = useMyPageData({
    enabled: !!user && online,
    myFramesRefresh: myFramesState.refresh,
  });
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const { importing, handleImport } = useImportPreset({
    reloadLocalFrames,
    onImported: () => setTab('frames'),
  });

  const openFrameDetail = (presetId: string) =>
    router.push({ pathname: '/frame-detail', params: { presetId } });

  const confirmDeleteMyFrame = (frame: Frame) => {
    confirmDeleteFrame({
      name: frame.name,
      onDelete: async () => {
        // Optimistic drop — if the server rejects we refresh to restore.
        // The list keeps id (= shareId) as its dedup key; the DELETE
        // endpoint takes the numeric Long PK (frame.serverId).
        myFramesState.remove(frame.id);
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
        <MypageHeader
          user={user}
          online={online}
          importing={importing}
          onImport={handleImport}
        />

        {!online && <OfflineBanner message="오프라인이라 게시한 프레임은 잠시 숨겼어요." />}

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <ProfileCard
            user={user}
            frameCount={(myFrames?.length ?? 0) + localFrames.length}
            bookmarkCount={bookmarks.length}
            photoCount={photos.length}
          />
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <StatsRow
            frameCount={(myFrames?.length ?? 0) + localFrames.length}
            bookmarkCount={bookmarks.length}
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
          {tab === 'bookmarks' && (
            <BookmarksTab bookmarks={bookmarks} onPress={(bm) => openFrameDetail(bm.openParams.presetId)} />
          )}
        </View>
      </ScrollView>
      <PhotoPreviewModal
        photo={previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        onDelete={async (p) => {
          // Sync the server side first when the row is linked. We
          // best-effort it: a failure (404 from a previously-deleted
          // remote, network down, …) shouldn't strand the user with
          // a tombstone they can't get rid of locally — surface a
          // toast and proceed with the local delete.
          if (p.serverId) {
            try {
              await deleteServerPhoto(p.serverId);
            } catch (e) {
              console.warn('[phosom:photos] server delete failed', e);
              toast.show({
                kind: 'info',
                message: '클라우드에서 못 지웠지만 기기에서는 삭제했어요.',
              });
            }
          }
          await deleteCapturedPhoto(p.id);
          setPreviewPhoto(null);
          setPhotos((prev) => prev.filter((x) => x.id !== p.id));
        }}
        onBackup={async (p) => {
          if (!p.serverFrameId) return;
          try {
            const ext = guessPhotoExt(p.filename);
            const photo = await backupPhoto({
              fileUri: capturedPhotoUri(p.filename),
              ext,
              frameId: p.serverFrameId,
              frameTitle: p.presetName ?? '',
            });
            await markBackedUp(p.id, {
              serverId: photo.id,
              imageUrl: photo.imageUrl,
            });
            const next = { ...p, serverId: photo.id, imageUrl: photo.imageUrl };
            setPhotos((prev) => prev.map((x) => (x.id === p.id ? next : x)));
            setPreviewPhoto(next);
            toast.show({ kind: 'success', message: '클라우드에 백업했어요.' });
          } catch (e) {
            console.warn('[phosom:photos] manual backup failed', e);
            alertActionFailed('백업 실패', e);
          }
        }}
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
