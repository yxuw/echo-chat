import type { AuthSession, SessionUser } from '@echochat/shared';
import { http } from './http';

export type AuthPayload = {
  account: string;
  password: string;
  nickname?: string;
};

export type UpdateProfilePayload = {
  nickname?: string;
  avatarUrl?: string;
};

export const authApi = {
  register: (payload: AuthPayload) => http.post<AuthSession>('/auth/register', payload),
  login: (payload: Omit<AuthPayload, 'nickname'>) => http.post<AuthSession>('/auth/login', payload),
  refresh: (refreshToken: string) =>
    http.post<AuthSession>('/auth/refresh', {
      refreshToken,
    }),
  logout: (refreshToken: string, accessToken: string) =>
    http.post<{ success: boolean }>(
      '/auth/logout',
      {
        refreshToken,
      },
      accessToken,
    ),
  me: (accessToken: string) => http.get<SessionUser>('/users/me', accessToken),
  updateMe: (payload: UpdateProfilePayload, accessToken: string) =>
    http.patch<SessionUser>('/users/me', payload, accessToken),
};
