import { create } from 'zustand';
import type { User } from '@/lib/api/types';
import { clearAllPendingAuthIntents } from '@/lib/auth/pendingIntentStorage';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';

type AuthState = {
  accessToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  welcomeBannerPending: boolean;
  showLoginModal: boolean;
  likedFrameIds: number[];
  likedAssetIds: number[];
};

type AuthActions = {
  setAuth: (accessToken: string, user: User) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: User) => void;
  setInitialized: (isInitialized: boolean) => void;
  setWelcomeBannerPending: (welcomeBannerPending: boolean) => void;
  setShowLoginModal: (show: boolean) => void;
  setLikedFrameIds: (ids: number[]) => void;
  setLikedAssetIds: (ids: number[]) => void;
  toggleLikedFrame: (id: number) => void;
  toggleLikedAsset: (id: number) => void;
  clearAuth: () => void;
};

type AuthStore = AuthState & AuthActions;

const INITIAL_STATE: AuthState = {
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  welcomeBannerPending: false,
  showLoginModal: false,
  likedFrameIds: [],
  likedAssetIds: [],
};

export const useAuthStore = create<AuthStore>()((set) => ({
  ...INITIAL_STATE,
  setAuth: (accessToken, user) =>
    set({ accessToken, user, isAuthenticated: true }),
  setAccessToken: (accessToken) =>
    set({ accessToken, isAuthenticated: true }),
  setUser: (user) => set({ user }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  setWelcomeBannerPending: (welcomeBannerPending) =>
    set({ welcomeBannerPending }),
  setShowLoginModal: (showLoginModal) => set({ showLoginModal }),
  setLikedFrameIds: (likedFrameIds) => set({ likedFrameIds }),
  setLikedAssetIds: (likedAssetIds) => set({ likedAssetIds }),
  toggleLikedFrame: (id) => set((state) => ({
    likedFrameIds: state.likedFrameIds.includes(id)
      ? state.likedFrameIds.filter(fId => fId !== id)
      : [...state.likedFrameIds, id]
  })),
  toggleLikedAsset: (id) => set((state) => ({
    likedAssetIds: state.likedAssetIds.includes(id)
      ? state.likedAssetIds.filter(aId => aId !== id)
      : [...state.likedAssetIds, id]
  })),
  clearAuth: () => {
    set({
      ...INITIAL_STATE,
      isInitialized: true,
    });
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.HAS_LOGGED_IN);
      clearAllPendingAuthIntents();
    }
  },
}));
