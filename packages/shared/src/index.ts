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
  fileName?: string;
  mimeType?: string;
  size?: number;
  duration?: number;
  width?: number;
  height?: number;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderNickname: string;
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'FILE' | 'SYSTEM';
  status: 'SENT' | 'REVOKED' | 'DELETED';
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
  pinnedAt: string | null;
  mutedAt: string | null;
  updatedAt: string;
};

export type ConversationMemberSummary = {
  id: string;
  joinedAt: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  isSelf: boolean;
  user: ConversationPeer;
};

export type ConversationDetail = ConversationSummary & {
  members: ConversationMemberSummary[];
  memberCount: number;
};

export type MessagePage = {
  items: ChatMessage[];
  hasMore: boolean;
  nextBeforeSentAt: string | null;
};

export type ConversationSync = {
  conversations: ConversationSummary[];
  serverTime: string;
};

export type ContactSummary = {
  id: string;
  remark: string | null;
  createdAt: string;
  user: ConversationPeer & {
    email: string | null;
    mobile: string | null;
  };
};

export type ContactRequestSummary = {
  id: string;
  direction: 'INCOMING' | 'OUTGOING';
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELED';
  message: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
  handledAt: string | null;
  user: ConversationPeer & {
    email: string | null;
    mobile: string | null;
  };
};

export type UploadedAsset = {
  url: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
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
    }
  | {
      event: 'message.updated';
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
