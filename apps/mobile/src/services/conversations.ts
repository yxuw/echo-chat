import type {
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  ConversationSync,
  MessagePage,
} from '@echochat/shared';
import { http } from './http';

export type SendMessagePayload = {
  type?: 'TEXT' | 'IMAGE' | 'AUDIO' | 'FILE' | 'SYSTEM';
  text?: string;
  url?: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
  duration?: number;
  clientMessageId?: string;
};

export const conversationsApi = {
  list: (token: string) => http.get<ConversationSummary[]>('/conversations', token),
  sync: (token: string, after?: string) =>
    http.get<ConversationSync>(
      `/conversations/sync${after ? `?after=${encodeURIComponent(after)}` : ''}`,
      token,
    ),
  createDirect: (payload: { account: string }, token: string) =>
    http.post<ConversationSummary>('/conversations/direct', payload, token),
  createGroup: (payload: { title?: string; memberUserIds: string[] }, token: string) =>
    http.post<ConversationSummary>('/conversations/groups', payload, token),
  detail: (conversationId: string, token: string) =>
    http.get<ConversationDetail>(`/conversations/${conversationId}`, token),
  update: (conversationId: string, payload: { title?: string }, token: string) =>
    http.patch<ConversationDetail>(`/conversations/${conversationId}`, payload, token),
  updateSettings: (
    conversationId: string,
    payload: { pinned?: boolean; muted?: boolean },
    token: string,
  ) => http.patch<ConversationSummary>(`/conversations/${conversationId}/settings`, payload, token),
  addMembers: (conversationId: string, payload: { memberUserIds: string[] }, token: string) =>
    http.post<ConversationDetail>(`/conversations/${conversationId}/members`, payload, token),
  removeMember: (conversationId: string, memberUserId: string, token: string) =>
    http.post<{ success: boolean }>(
      `/conversations/${conversationId}/members/${memberUserId}/remove`,
      undefined,
      token,
    ),
  updateMemberRole: (
    conversationId: string,
    memberUserId: string,
    payload: { role: 'OWNER' | 'ADMIN' | 'MEMBER' },
    token: string,
  ) =>
    http.patch<ConversationDetail>(
      `/conversations/${conversationId}/members/${memberUserId}/role`,
      payload,
      token,
    ),
  leave: (conversationId: string, token: string) =>
    http.post<{ success: boolean }>(`/conversations/${conversationId}/leave`, undefined, token),
  messages: (
    conversationId: string,
    token: string,
    options: { beforeSentAt?: string; afterSentAt?: string; limit?: number } = {},
  ) => {
    const params = new URLSearchParams();

    if (options.beforeSentAt) {
      params.set('beforeSentAt', options.beforeSentAt);
    }

    if (options.afterSentAt) {
      params.set('afterSentAt', options.afterSentAt);
    }

    if (options.limit) {
      params.set('limit', String(options.limit));
    }

    const query = params.toString();
    return http.get<MessagePage>(
      `/conversations/${conversationId}/messages${query ? `?${query}` : ''}`,
      token,
    );
  },
  sendText: (
    conversationId: string,
    payload: { text: string; clientMessageId: string },
    token: string,
  ) => http.post<ChatMessage>(`/conversations/${conversationId}/messages`, payload, token),
  send: (conversationId: string, payload: SendMessagePayload, token: string) =>
    http.post<ChatMessage>(`/conversations/${conversationId}/messages`, payload, token),
  revokeMessage: (conversationId: string, messageId: string, token: string) =>
    http.post<ChatMessage>(
      `/conversations/${conversationId}/messages/${messageId}/revoke`,
      undefined,
      token,
    ),
  deleteMessage: (conversationId: string, messageId: string, token: string) =>
    http.post<{ success: boolean }>(
      `/conversations/${conversationId}/messages/${messageId}/delete`,
      undefined,
      token,
    ),
};
