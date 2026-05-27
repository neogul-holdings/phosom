import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentUser, useFrameDetail, useOnlineStatus } from '@/online';
import { FrameDetailActions } from '@/components/frame-detail/FrameDetailActions';
import { FrameDetailHeader } from '@/components/frame-detail/FrameDetailHeader';
import { FrameDetailMeta } from '@/components/frame-detail/FrameDetailMeta';
import { FrameThumbnailCard } from '@/components/frame-detail/FrameThumbnailCard';
import { VisibilitySelector } from '@/components/frame-detail/VisibilitySelector';
import { useFrameDetailDownload } from '@/components/frame-detail/hooks/useFrameDetailDownload';
import { useFrameDetailLike } from '@/components/frame-detail/hooks/useFrameDetailLike';
import { useFrameDetailMutations } from '@/components/frame-detail/hooks/useFrameDetailMutations';
import { useFrameDetailRestore } from '@/components/frame-detail/hooks/useFrameDetailRestore';
import { useFrameDetailUpload } from '@/components/frame-detail/hooks/useFrameDetailUpload';
import { useFrameDetailViewModel } from '@/components/frame-detail/hooks/useFrameDetailViewModel';
import { useFrameDetailVisibility } from '@/components/frame-detail/hooks/useFrameDetailVisibility';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { goBackOrHome } from '@/lib/navigation';

export default function FrameDetail() {
  const insets = useSafeAreaInsets();
  const { presetId, promptUpload, autoUpload, visibility, categoryIds, liked } =
    useLocalSearchParams<{
      presetId?: string;
      promptUpload?: string;
      /** Set to "1" by frame-register when the user already picked a
          server visibility — skip the "지금 게시 / 나중에" dialog and
          upload immediately. promptUpload still drives the dialog flow
          for edit-mode saves where intent is ambiguous. */
      autoUpload?: string;
      visibility?: string;
      /** Comma-separated category ids, set by frame-register. Parsed
          back into number[] before reaching uploadFrame. Empty/missing
          means \"no categories\". */
      categoryIds?: string;
      /** "1"/"0" carrying the navigating listing's likedByMe so the
          detail page can render the heart in the correct fill state on
          mount. The detail endpoint doesn't include isLiked, so without
          this hint the heart would always start outlined even when the
          user already liked the frame. Omit for deep-link / share-link
          entries where no listing state exists. */
      liked?: string;
    }>();
  const likedSeed = liked === '1' ? true : liked === '0' ? false : undefined;
  const {
    loaded,
    resolvedPath,
    error,
    serverMetaError,
    serverFrame,
    setServerFrame,
    isServerFrame,
    isDownloaded,
    downloading,
    download,
    reload,
  } = useFrameDetail({ presetId, likedByMeSeed: likedSeed });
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
    autoUpload,
    pendingVisibility: visibility,
    pendingCategoryIds: categoryIds,
  });
  const {
    deleting,
    handleDelete,
    updatingThumbnail,
    editThumbnail,
  } = useFrameDetailMutations({
    loaded,
    resolvedPath,
    serverFrame,
    displayName,
    isLocalUserPreset,
    canEditThumbnail,
    presetId,
    setThumbnailOverride,
  });
  const { handleDownload, handleBlockedAction } = useFrameDetailDownload({
    download,
    online,
  });
  const { canRestore, restoring, handleRestore } = useFrameDetailRestore({
    presetId,
    isLocalUserPreset,
    displayName,
    reload,
  });
  const { pending: visibilityPending, change: changeVisibility } =
    useFrameDetailVisibility({ serverFrame, setServerFrame });

  // Owner = signed-in user matches frame's creator id (both are
  // string-encoded Long ids). Anonymous viewers and other users see
  // no visibility controls.
  const isOwner = !!serverFrame && !!user && serverFrame.owner.id === user.id;

  // Share is offered when the frame is server-hosted AND its
  // visibility lets a recipient actually open the link (PRIVATE
  // returns 404 to anyone but the owner, so sharing those links is
  // pointless). Anyone — owner or not — can share a public/link-only
  // frame; we don't gate on isOwner.
  const canShare =
    !!serverFrame && serverFrame.isPublic !== 'PRIVATE';
  const handleShare = useCallback(async () => {
    if (!serverFrame) return;
    // The web app at phosom.me has no `/share/...` route; the
    // public frame detail page is `/frames/<id>` and consumes the
    // same backend `GET /api/v1/frames/{shareId}` we use here. Keep
    // the link path in sync with the web router.
    const url = `https://phosom.me/frames/${serverFrame.id}`;
    const message = `"${serverFrame.name}" 프레임을 공유했어요.\n${url}`;
    console.log(`[phosom:share] open shareSheet shareId=${serverFrame.id}`);
    try {
      await Share.share({ message, url });
    } catch (e) {
      console.warn('[phosom:share] share failed', e);
    }
  }, [serverFrame]);

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
        <PlaceholderHeader />
        <View style={styles.placeholderBody}>
          <Text style={styles.placeholderError}>{error}</Text>
          <View style={styles.placeholderActions}>
            <Pressable style={styles.retryBtn} onPress={reload}>
              <Text style={styles.retryBtnText}>다시 시도</Text>
            </Pressable>
            <Pressable onPress={goBackOrHome} hitSlop={8}>
              <Text style={styles.backLink}>돌아가기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // Pre-download server frames render from `serverFrame` metadata only.
  // Bundled / local presets always have `loaded` populated by the time the
  // resolver returns, so the spinner is only shown while we wait for the
  // initial metadata or zip-extraction round.
  if (!loaded && !serverFrame) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
        <PlaceholderHeader />
        <View style={styles.placeholderBody}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      </View>
    );
  }

  const editFrame = () => {
    if (!presetId || !resolvedPath) return;
    router.push({ pathname: '/editor', params: { presetId } });
  };

  const shootFrame = () => {
    if (!presetId || !resolvedPath) return;
    // serverFrameId carries the backend's Long PK so the post-capture
    // auto-backup can populate POST /photos { frameId }. We forward it
    // only when the frame is actually server-hosted; bundled and
    // local-user frames pass through without it and skip the backup
    // leg gracefully (the backup helper requires a frameId).
    const params: Record<string, string> = { presetId, title: displayName };
    if (serverFrame) params.serverFrameId = serverFrame.serverId;
    router.push({ pathname: '/camera-session', params });
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
      <FrameDetailHeader
        title={displayName}
        liked={serverFrame ? (serverFrame.likedByMe ?? false) : null}
        onToggleLike={serverFrame ? handleToggleLike : undefined}
        onShare={canShare ? handleShare : undefined}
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
          showOfflineBanner={!!serverFrame || (!!presetId && !resolvedPath)}
        />

        {serverMetaError && (
          <View style={styles.metaErrorBanner}>
            <Text style={styles.metaErrorText}>{serverMetaError}</Text>
            <Pressable onPress={reload} hitSlop={8}>
              <Text style={styles.metaErrorRetry}>다시 시도</Text>
            </Pressable>
          </View>
        )}

        {isOwner && serverFrame && (
          <View style={styles.visibilitySection}>
            <Text style={styles.visibilityLabel}>공개 범위</Text>
            <VisibilitySelector
              value={serverFrame.isPublic}
              onChange={changeVisibility}
              disabled={visibilityPending}
            />
          </View>
        )}

        <FrameDetailActions
          onShoot={shootFrame}
          onEdit={editFrame}
          onRestore={canRestore ? handleRestore : undefined}
          restoring={restoring}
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

// Minimal header used during loading / error states. Renders only the
// back button so the user always has a way out — the full header
// requires data we don't yet have.
function PlaceholderHeader() {
  return (
    <View style={styles.placeholderHeader}>
      <RoundIconButton icon="chevron-left" onPress={goBackOrHome} iconSize={18} />
    </View>
  );
}

const styles = StyleSheet.create({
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
  metaErrorBanner: {
    marginHorizontal: Spacing.five,
    marginBottom: Spacing.three,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaErrorText: {
    flex: 1,
    fontSize: 12,
    color: '#92400e',
    lineHeight: 16,
  },
  metaErrorRetry: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeA.accent,
    marginLeft: 10,
  },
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
  placeholderActions: {
    marginTop: 20,
    alignItems: 'center',
    gap: 12,
  },
  retryBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.accent,
  },
  retryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  backLink: {
    color: ThemeA.ink2,
    fontSize: 13,
  },
});
