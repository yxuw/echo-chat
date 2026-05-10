import { defineStore } from 'pinia';
import type { AuthSession, SessionUser } from '@echochat/shared';

const STORAGE_KEY = 'echochat.session';

export const useSessionStore = defineStore('session', {
  state: () => ({
    accessToken: '',
    refreshToken: '',
    user: undefined as SessionUser | undefined,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.accessToken && state.user),
  },
  actions: {
    hydrate() {
      const session = uni.getStorageSync(STORAGE_KEY) as AuthSession | '';

      if (!session) {
        return;
      }

      this.accessToken = session.accessToken;
      this.refreshToken = session.refreshToken;
      this.user = session.user;
    },
    setSession(payload: AuthSession) {
      this.accessToken = payload.accessToken;
      this.refreshToken = payload.refreshToken;
      this.user = payload.user;
      uni.setStorageSync(STORAGE_KEY, payload);
    },
    updateUser(user: SessionUser) {
      this.user = user;

      if (!this.accessToken || !this.refreshToken) {
        return;
      }

      const current = uni.getStorageSync(STORAGE_KEY) as AuthSession | '';
      uni.setStorageSync(STORAGE_KEY, {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        expiresIn: current ? current.expiresIn : 0,
        user,
      } satisfies AuthSession);
    },
    clearSession() {
      this.accessToken = '';
      this.refreshToken = '';
      this.user = undefined;
      uni.removeStorageSync(STORAGE_KEY);
    },
  },
});
