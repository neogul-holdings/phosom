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
  getRefreshToken,
  isSignedIn,
  onTokensCleared,
  refreshAccessToken,
  saveTokens,
} from './auth/tokens';

export {
  fetchCurrentUser,
  loginWithGoogle,
  signOut,
  useCurrentUser,
  type SessionUser,
} from './auth/session';

export { default as LoginScreen } from './auth/LoginScreen';

export { OfflineBanner } from './ui/OfflineBanner';

export {
  createFrame,
  deleteFrame,
  getFeaturedFrame,
  getFrame,
  listFrames,
  listMyFrames,
  recordDownload,
  requestUploadUrls,
  toggleLike,
  updateFrame,
  type CreateFrameInput,
  type DownloadResponse,
  type Frame,
  type FramePage,
  type FrameSort,
  type LikeResponse,
  type OwnerRef,
  type UploadUrls,
} from './frames/api';

export { uploadFrame, type UploadFrameInput } from './frames/upload';

export {
  getCachedServerPresetUri,
  hasCachedServerPreset,
  invalidateCachedPreset,
  resolveServerPresetUri,
} from './frames/presetDownload';

export { prefetchBookmarkedServerFrames } from './frames/prefetch';

export { toFrameDetail, toFrameSummary } from './frames/adapters';

export {
  useInfiniteFrames,
  type InfiniteFramesState,
} from './frames/hooks/useInfiniteFrames';

export {
  useInfiniteMyFrames,
  type InfiniteMyFramesState,
} from './frames/hooks/useInfiniteMyFrames';

export {
  useFrameDetail,
  type FrameDetailData,
} from './frames/hooks/useFrameDetail';
