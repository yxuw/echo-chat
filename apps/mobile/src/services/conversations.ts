import type { ChatMessage, ConversationSummary } from '@echochat/shared';
import { http } from './http';

export const conversationsApi = {
  list: (token: string) => http.get<ConversationSummary[]>('/conversations', token),
  createDirect: (payload: { account: string }, token: string) =>
    http.post<ConversationSummary>('/conversations/direct', payload, token),
  messages: (conversationId: string, token: string) =>
    http.get<ChatMessage[]>(`/conversations/${conversationId}/messages`, token),
  sendText: (conversationId: string, payload: { text: string; clientMessageId: string }, token: string) =>
    http.post<ChatMessage>(`/conversations/${conversationId}/messages`, payload, token),
};
