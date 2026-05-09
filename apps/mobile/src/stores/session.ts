import { defineStore } from 'pinia';

type SessionUser = {
  id: string;
  nickname: string;
  avatarUrl?: string;
};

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
    setSession(payload: { accessToken: string; refreshToken: string; user: SessionUser }) {
      this.accessToken = payload.accessToken;
      this.refreshToken = payload.refreshToken;
      this.user = payload.user;
    },
    clearSession() {
      this.accessToken = '';
      this.refreshToken = '';
      this.user = undefined;
    },
  },
});
