// Public facade for the online module. All callers outside src/online/
// should import from here — never reach into the http/ auth/ frames/
// subdirectories directly. This keeps the surface area auditable and
// lets us swap internals without rippling through the app.

export { API_BASE_URL, ApiError, request } from './http/client';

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
