// Public facade for the online module. All callers outside src/online/
// should import from here — never reach into the http/ auth/ frames/
// subdirectories directly. This keeps the surface area auditable and
// lets us swap internals without rippling through the app.

export {
  API_BASE_URL,
  ApiError,
  probeOnline,
  request,
  withOfflineFallback,
} from './http/client';

export { OnlineStatus, isNetworkError, type Status } from './status/OnlineStatus';
export { useOnlineStatus } from './status/useOnlineStatus';

export {
  clearTokens,
  getAccessToken,
  isSignedIn,
  onTokensCleared,
  refreshAccessToken,
  saveAccessToken,
} from './auth/tokens';

export {
  fetchCurrentUser,
  loginWithProvider,
  signOut,
  useCurrentUser,
  type LoginCredential,
  type LoginProvider,
  type LoginResult,
  type SessionUser,
} from './auth/session';

export { default as LoginScreen } from './auth/LoginScreen';

export { OfflineBanner } from './ui/OfflineBanner';

export {
  contentTypeForExt,
  getPresignedUrl,
  type AllowedContentType,
  type FilePrefix,
  type PresignedUrlPair,
} from './files';

export { listBanners, type Banner } from './banners';

export {
  createAsset,
  deleteAsset,
  getAsset,
  likeAsset,
  listAssets,
  listAssetsByTag,
  listMyAssets,
  searchAssets,
  unlikeAsset,
  updateAsset,
  type AssetCategory,
  type AssetCreator,
  type AssetDetail,
  type AssetItem,
  type AssetPage,
  type AssetVisibility,
  type CreateAssetInput,
  type UpdateAssetInput,
} from './assets/api';

export { downloadAndIngestAsset, type IngestedAsset } from './assets/download';

export { publishSticker, type PublishStickerInput } from './assets/upload';

export {
  deletePhoto,
  listMyPhotos,
  savePhoto,
  type Photo,
  type PhotoPage,
  type SavePhotoInput,
} from './photos/api';

export { backupPhoto, type BackupPhotoInput } from './photos/upload';

export {
  checkNickname,
  updateProfile,
  withdrawAccount,
  type NicknameAvailability,
  type NicknameUnavailableReason,
  type UpdateProfileInput,
} from './users';

export {
  createFrame,
  deleteFrame,
  getFrame,
  likeFrame,
  listFrames,
  listFramesByTag,
  listMyFrames,
  listMyLikedFrames,
  searchFrames,
  unlikeFrame,
  updateFrame,
  type CreateFrameInput,
  type DownloadResponse,
  type Frame,
  type FramePage,
  type FrameSort,
  type FrameVisibility,
  type OwnerRef,
  type UpdateFrameInput,
  type UploadUrls,
} from './frames/api';

// Phase 2B placeholders — separated so deleting them later is a
// single-file change. See ./frames/legacy.ts.
export { recordDownload, requestUploadUrls } from './frames/legacy';

export { uploadFrame, type UploadFrameInput } from './frames/upload';

export {
  getCachedServerPresetUri,
  hasCachedServerPreset,
  invalidateCachedPreset,
  resolveServerPresetUri,
} from './frames/presetDownload';

export { toFrameDetail, toFrameSummary } from './frames/adapters';

export {
  useInfiniteFrames,
  type InfiniteFramesState,
} from './frames/hooks/useInfiniteFrames';

export {
  useInfiniteFrameQuery,
  type FrameQueryFetcher,
  type InfiniteFrameQueryState,
} from './frames/hooks/useInfiniteFrameQuery';

export {
  useInfiniteMyFrames,
  type InfiniteMyFramesState,
} from './frames/hooks/useInfiniteMyFrames';

export {
  useInfiniteLikedFrames,
  type InfiniteLikedFramesState,
} from './frames/hooks/useInfiniteLikedFrames';

export {
  useFrameDetail,
  type FrameDetailData,
} from './frames/hooks/useFrameDetail';
