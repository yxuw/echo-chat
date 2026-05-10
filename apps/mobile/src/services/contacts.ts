import type { ContactRequestSummary, ContactSummary, ConversationSummary } from '@echochat/shared';
import { http } from './http';

export const contactsApi = {
  list: (token: string) => http.get<ContactSummary[]>('/contacts', token),
  add: (payload: { account: string; remark?: string }, token: string) =>
    http.post<ContactSummary>('/contacts', payload, token),
  requests: (token: string) => http.get<ContactRequestSummary[]>('/contacts/requests', token),
  sendRequest: (payload: { account: string; message?: string; remark?: string }, token: string) =>
    http.post<ContactRequestSummary>('/contacts/requests', payload, token),
  acceptRequest: (requestId: string, token: string) =>
    http.post<ContactRequestSummary>(`/contacts/requests/${requestId}/accept`, undefined, token),
  rejectRequest: (requestId: string, token: string) =>
    http.post<ContactRequestSummary>(`/contacts/requests/${requestId}/reject`, undefined, token),
  cancelRequest: (requestId: string, token: string) =>
    http.post<ContactRequestSummary>(`/contacts/requests/${requestId}/cancel`, undefined, token),
  update: (contactId: string, payload: { remark?: string }, token: string) =>
    http.patch<ContactSummary>(`/contacts/${contactId}`, payload, token),
  remove: (contactId: string, token: string) =>
    http.delete<{ success: boolean }>(`/contacts/${contactId}`, token),
  createConversation: (contactId: string, token: string) =>
    http.post<ConversationSummary>(`/contacts/${contactId}/conversation`, undefined, token),
};
