import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentUser, useFrameDetail, useOnlineStatus } from '@/online';
import { FrameDetailActions } from '@/components/frame-detail/FrameDetailActions';
import { FrameDetailHeader } from '@/components/frame-detail/FrameDetailHeader';
import { FrameDetailMeta } from '@/components/frame-detail/FrameDetailMeta';
import { FrameThumbnailCard } from '@/components/frame-detail/FrameThumbnailCard';
import { useFrameDetailDownload } from '@/components/frame-detail/hooks/useFrameDetailDownload';
import { useFrameDetailLike } from '@/components/frame-detail/hooks/useFrameDetailLike';
import { useFrameDetailMutations } from '@/components/frame-detail/hooks/useFrameDetailMutations';
import { useFrameDetailUpload } from '@/components/frame-detail/hooks/useFrameDetailUpload';
import { useFrameDetailViewModel } from '@/components/frame-detail/hooks/useFrameDetailViewModel';
import { ThemeA } from '@/constants/theme';

export default function FrameDetail() {
  const insets = useSafeAreaInsets();
  const { presetId, promptUpload, visibility } = useLocalSearchParams<{
    presetId?: string;
    promptUpload?: string;
    visibility?: string;
  }>();
  const {
    loaded,
    resolvedPath,
    error,
    serverFrame,
    setServerFrame,
    bookmarked,
    setBookmarked,
    isServerFrame,
    isDownloaded,
    downloading,
    download,
  } = useFrameDetail({ presetId });
  // After updating the thumbnail we keep the picked URI here so the screen
  // shows the new image immediately. The cache from useFrameDetail would
  // still hold the old file until the user re-enters the screen.
  const [thumbnailOverride, setThumbnailOverride] = useState<string | null>(null);
  const user = useCurrentUser();
  const online = useOnlineStatus();

  const {
    displayName,
    displayDescription,
    displayAuthor,
    updatedDate,
    displayThumbnail,
    aspectRatio,
    isLocalUserPreset,
    canDelete,
    canUpload,
    canEditThumbnail,
    showDownloadedBadge,
  } = useFrameDetailViewModel({
    loaded,
    serverFrame,
    user,
    online,
    resolvedPath,
    thumbnailOverride,
    isServerFrame,
    isDownloaded,
  });

  const { handleToggleLike } = useFrameDetailLike({
    serverFrame,
    setServerFrame,
    online,
  });
  const { uploading, upload: handleUpload } = useFrameDetailUpload({
    loaded,
    resolvedPath,
    canUpload,
    promptUpload,
    pendingVisibility: visibility,
  });
  const {
    deleting,
    handleDelete,
    updatingThumbnail,
    editThumbnail,
    exportFrame,
    handleToggleBookmark,
  } = useFrameDetailMutations({
    loaded,
    resolvedPath,
    serverFrame,
    displayName,
    isLocalUserPreset,
    canEditThumbnail,
    presetId,
    setBookmarked,
    setThumbnailOverride,
  });
  const { handleDownload, handleBlockedAction } = useFrameDetailDownload({
    download,
    online,
  });

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: ThemeA.bg,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}>
        <Text style={{ color: ThemeA.danger, textAlign: 'center' }}>{error}</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: ThemeA.ink2 }}>돌아가기</Text>
        </Pressable>
      </View>
    );
  }

  // Pre-download server frames render from `serverFrame` metadata only.
  // Bundled / local presets always have `loaded` populated by the time the
  // resolver returns, so the spinner is only shown while we wait for the
  // initial metadata or zip-extraction round.
  if (!loaded && !serverFrame) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: ThemeA.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <ActivityIndicator color={ThemeA.accent} />
      </View>
    );
  }

  const editFrame = () => {
    if (!presetId || !resolvedPath) return;
    router.push({ pathname: '/editor', params: { presetId } });
  };

  const shootFrame = () => {
    if (!presetId || !resolvedPath) return;
    router.push({
      pathname: '/camera-session',
      params: { presetId, title: displayName },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
      <FrameDetailHeader
        title={displayName}
        bookmarked={bookmarked}
        onToggleBookmark={handleToggleBookmark}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <FrameThumbnailCard
          thumbnailUri={displayThumbnail}
          aspectRatio={aspectRatio}
          showDownloadedBadge={showDownloadedBadge}
          canEditThumbnail={canEditThumbnail}
          updatingThumbnail={updatingThumbnail}
          onEditThumbnail={editThumbnail}
        />

        <FrameDetailMeta
          name={displayName}
          author={displayAuthor}
          description={displayDescription}
          updatedDate={updatedDate}
          online={online}
          serverFrame={serverFrame}
          showOfflineBanner={!!serverFrame || (!!presetId && !resolvedPath)}
          onToggleLike={handleToggleLike}
        />

        <FrameDetailActions
          onShoot={shootFrame}
          onEdit={editFrame}
          onExport={exportFrame}
          onDelete={handleDelete}
          canDelete={canDelete}
          deleting={deleting}
          onUpload={handleUpload}
          canUpload={canUpload}
          uploading={uploading}
          isDownloaded={!isServerFrame || isDownloaded}
          onDownload={isServerFrame && !isDownloaded ? handleDownload : undefined}
          downloading={downloading}
          onPresetActionBlocked={handleBlockedAction}
        />
      </ScrollView>
    </View>
  );
}
