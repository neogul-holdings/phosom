import { create } from 'zustand';
import type { User } from '@/lib/api/types';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';

type AuthState = {
  accessToken: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  welcomeBannerPending: boolean;
  showLoginModal: boolean;
};

type AuthActions = {
  setAuth: (accessToken: string, user: User) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: User) => void;
  setInitialized: (isInitialized: boolean) => void;
  setWelcomeBannerPending: (welcomeBannerPending: boolean) => void;
  setShowLoginModal: (show: boolean) => void;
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
  clearAuth: () => {
    set({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      welcomeBannerPending: false,
      showLoginModal: false,
    });
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.HAS_LOGGED_IN);
    }
  },
}));
