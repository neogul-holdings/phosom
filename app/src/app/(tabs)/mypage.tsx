import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { presetThumbnailCachePath } from '@/lib/paths';
import { deletePreset } from '@/lib/preset';
import {
  backupPhoto,
  deleteFrame,
  deletePhoto as deleteServerPhoto,
  OfflineBanner,
  signOut,
  useCurrentUser,
  useInfiniteMyFrames,
  useOnlineStatus,
  type Frame,
} from '@/online';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { RoundIconButton } from '@/components/RoundIconButton';
import { BookmarksTab } from '@/components/mypage/BookmarksTab';
import { FramesTab } from '@/components/mypage/FramesTab';
import { MypageTabs, isMypageTabId, type MypageTabId } from '@/components/mypage/MypageTabs';
import { PhotosTab } from '@/components/mypage/PhotosTab';
import { ProfileCard } from '@/components/mypage/ProfileCard';
import { StatsRow } from '@/components/mypage/StatsRow';
import { Spacing, ThemeA } from '@/constants/theme';
import { BookmarkedFrame, listBookmarkedFrames } from '@/lib/bookmarkedFrames';
import {
  CapturedPhotoRecord,
  deleteCapturedPhoto,
  listCapturedPhotos,
  markBackedUp,
} from '@/lib/capturedPhotos';
import { capturedPhotoUri } from '@/lib/paths';
import { syncRemotePhotos } from '@/lib/photoSync';
import { importPreset } from '@/lib/preset';
import { reconcileIndex } from '@/lib/presetIndex';

type LocalFrame = { presetId: string; name: string; thumbnailUri?: string };

function guessPhotoExt(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : 'png';
}

function thumbnailUriFor(presetId: string): string | undefined {
  const path = presetThumbnailCachePath(presetId);
  return new File(path).exists ? path : undefined;
}

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: MypageTabId }>();
  const user = useCurrentUser();
  const dialog = useDialog();
  const toast = useToast();
  const [tab, setTab] = useState<MypageTabId>(
    isMypageTabId(params.tab) ? params.tab : 'frames',
  );

  useEffect(() => {
    if (isMypageTabId(params.tab)) setTab(params.tab);
  }, [params.tab]);
  const [localFrames, setLocalFrames] = useState<LocalFrame[]>([]);
  const online = useOnlineStatus();
  const myFramesState = useInfiniteMyFrames({ enabled: !!user && online, pageSize: 20 });
  const myFrames = myFramesState.items;
  const [photos, setPhotos] = useState<CapturedPhotoRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedFrame[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const [importing, setImporting] = useState(false);

  const reloadLocalFrames = useCallback(async () => {
    const entries = await reconcileIndex();
    const next = entries.map((e) => ({
      presetId: e.presetId,
      name: e.name,
      thumbnailUri: thumbnailUriFor(e.presetId),
    }));
    setLocalFrames(next);
    return next;
  }, []);

  const handleImportPreset = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      if (!asset.name.endsWith('.frame.preset')) {
        void dialog.alert({
          title: '가져오기 실패',
          message: '.frame.preset 파일만 가져올 수 있어요.',
        });
        return;
      }
      const importedId = await importPreset(asset.uri);
      const entries = await reloadLocalFrames();
      setTab('frames');
      const importedName = entries.find((e) => e.presetId === importedId)?.name ?? '프레임';
      toast.show({
        kind: 'success',
        message: `"${importedName}" 프레임이 추가되었어요.`,
      });
    } catch (e) {
      alertActionFailed('가져오기 실패', e);
    } finally {
      setImporting(false);
    }
  }, [importing, reloadLocalFrames, dialog, toast]);

  // useInfiniteMyFrames hands back a fresh `refresh` callback on every
  // render, which would otherwise re-fire the focus effect every time
  // the photos/frames state churns and double-trigger /users/me/photos.
  // Stash it through a ref so the effect's dep list only reacts to
  // session/online flips.
  const refreshFramesRef = useRef(myFramesState.refresh);
  useEffect(() => {
    refreshFramesRef.current = myFramesState.refresh;
  });
  // Same pattern for the photo sync — guards against the focus effect
  // re-running mid-flight (rapid tab switches) by only kicking off a
  // new sync when none is currently in progress.
  const syncingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      reloadLocalFrames();
      // Reconcile with the server first when possible so any photos
      // backed up on another device land in the table before we read
      // it for display. The sync is best-effort — a network failure
      // resolves to a no-op so the gallery still loads.
      const runSync = !syncingRef.current;
      if (runSync) {
        syncingRef.current = true;
        void syncRemotePhotos()
          .catch((err) => console.warn('[phosom:photos] sync failed', err))
          .finally(() => {
            syncingRef.current = false;
            listCapturedPhotos().then(setPhotos);
          });
      } else {
        // A sync is already in flight; just refresh from the local DB
        // so the UI catches any rows that landed during this focus.
        listCapturedPhotos().then(setPhotos);
      }
      listBookmarkedFrames().then(setBookmarks);
      // The server-frame list is owned by useInfiniteMyFrames; refresh it
      // here so deletions / new uploads from elsewhere surface on focus.
      if (user && online) refreshFramesRef.current();
    }, [reloadLocalFrames, user, online]),
  );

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
        <View style={styles.topBar}>
          <Text style={styles.title}>마이페이지</Text>
          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <RoundIconButton
              icon="download"
              onPress={handleImportPreset}
              disabled={importing}
              accessibilityLabel="프레임 가져오기"
              color={importing ? ThemeA.muted : ThemeA.ink}
              iconSize={18}
            />
            <RoundIconButton
              icon={user ? 'settings' : 'user'}
              accessibilityLabel={user ? '로그아웃' : '로그인'}
              iconSize={18}
              disabled={!user && !online}
              color={!user && !online ? ThemeA.muted : ThemeA.ink}
              onPress={() => {
                if (!user) {
                  if (!online) {
                    toast.show({
                      kind: 'info',
                      message: '오프라인이라 로그인은 잠시 쉬어가요.',
                    });
                    return;
                  }
                  router.push('/login');
                  return;
                }
                void dialog
                  .confirm({
                    title: '로그아웃',
                    message: '정말 로그아웃할까요?',
                    confirmText: '로그아웃',
                    destructive: true,
                  })
                  .then((ok) => {
                    if (ok) void signOut();
                  });
              }}
            />
          </View>
        </View>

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
  topBar: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700', color: ThemeA.ink, letterSpacing: -0.5 },
  grid: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
