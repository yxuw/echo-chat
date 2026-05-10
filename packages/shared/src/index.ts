export const APP_NAME = 'EchoChat';

export const API_PREFIX = '/api';

export type ApiResponse<T> = {
  code: number;
  message: string;
  data: T;
};

export type HealthStatus = {
  name: typeof APP_NAME;
  status: 'ok';
  timestamp: string;
};

export type SessionUser = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  mobile: string | null;
  email: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export type AuthSession = AuthTokens & {
  user: SessionUser;
};

export type MessageContent = {
  text?: string;
  url?: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderNickname: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'SYSTEM';
  content: MessageContent;
  sentAt: string;
  isMine: boolean;
};

export type ConversationPeer = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
};

export type ConversationSummary = {
  id: string;
  type: 'DIRECT' | 'GROUP';
  title: string;
  avatarUrl: string | null;
  peer: ConversationPeer | null;
  lastMessage: ChatMessage | null;
  unreadCount: number;
  updatedAt: string;
};

export type RealtimeServerMessage =
  | {
      event: 'connected';
      payload: {
        userId: string;
      };
    }
  | {
      event: 'message.created';
      payload: ChatMessage;
    };

export type RealtimeClientMessage =
  | {
      event: 'message.delivered';
      payload: {
        messageId: string;
      };
    }
  | {
      event: 'message.read';
      payload: {
        conversationId: string;
        messageId?: string;
      };
    };
