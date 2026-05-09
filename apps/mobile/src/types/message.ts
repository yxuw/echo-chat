export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'SYSTEM';
  content: {
    text?: string;
    url?: string;
  };
  sentAt: string;
};
