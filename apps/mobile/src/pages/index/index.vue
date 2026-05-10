<script setup lang="ts">
import { ref } from 'vue';
import { onHide, onShow } from '@dcloudio/uni-app';
import type { ChatMessage, ConversationSummary } from '@echochat/shared';
import { authApi } from '../../services/auth';
import { conversationsApi } from '../../services/conversations';
import { RealtimeClient } from '../../services/realtime';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const conversations = ref<ConversationSummary[]>([]);
const lastSyncAt = ref('');
const realtimeClient = new RealtimeClient();

async function ensureSession() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return false;
  }

  try {
    const user = await authApi.me(sessionStore.accessToken);
    sessionStore.user = user;
    return true;
  } catch {
    sessionStore.clearSession();
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return false;
  }
}

async function loadConversations() {
  if (!(await ensureSession())) {
    return;
  }

  const sync = await conversationsApi.sync(sessionStore.accessToken, lastSyncAt.value || undefined);
  mergeConversations(sync.conversations);
  lastSyncAt.value = sync.serverTime;
}

function connectRealtime() {
  if (!sessionStore.accessToken) {
    return;
  }

  realtimeClient.close();
  realtimeClient.connect({
    token: sessionStore.accessToken,
    onOpen: () => {
      void loadConversations();
    },
    onMessage: (message) => {
      if (message.event === 'message.updated') {
        applyIncomingMessage(message.payload);
        return;
      }

      if (message.event !== 'message.created') {
        return;
      }

      applyIncomingMessage(message.payload);
    },
  });
}

function mergeConversations(nextConversations: ConversationSummary[]) {
  const conversationMap = new Map(conversations.value.map((item) => [item.id, item]));

  for (const conversation of nextConversations) {
    conversationMap.set(conversation.id, conversation);
  }

  conversations.value = sortConversations(Array.from(conversationMap.values()));
}

function applyIncomingMessage(message: ChatMessage) {
  const index = conversations.value.findIndex((item) => item.id === message.conversationId);

  if (index === -1) {
    void loadConversations();
    return;
  }

  const conversation = conversations.value[index];
  conversations.value.splice(index, 1, {
    ...conversation,
    lastMessage: message,
    unreadCount: conversation.unreadCount + (message.isMine || conversation.mutedAt ? 0 : 1),
    updatedAt: message.sentAt,
  });
  conversations.value = sortConversations(conversations.value);
}

function sortConversations(items: ConversationSummary[]) {
  return [...items].sort((a, b) => {
    const pinnedDiff = Number(Boolean(b.pinnedAt)) - Number(Boolean(a.pinnedAt));

    if (pinnedDiff !== 0) {
      return pinnedDiff;
    }

    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

function openConversation(conversation: ConversationSummary) {
  conversation.unreadCount = 0;
  uni.navigateTo({
    url: `/pages/chat/chat?conversationId=${conversation.id}&title=${encodeURIComponent(
      conversation.title,
    )}&type=${conversation.type}`,
  });
}

function formatPreview(conversation: ConversationSummary) {
  const message = conversation.lastMessage;

  if (!message) {
    return '还没有消息，打个招呼吧。';
  }

  if (message.status === 'REVOKED') {
    return '消息已撤回';
  }

  if (message.type === 'IMAGE') {
    return '[图片]';
  }

  if (message.type === 'AUDIO') {
    return '[语音]';
  }

  if (message.type === 'FILE') {
    return `[文件] ${message.content.fileName || ''}`.trim();
  }

  return message.content.text || '还没有消息，打个招呼吧。';
}

function formatTime(value: string) {
  const date = new Date(value);
  return `${date.getHours().toString().padStart(2, '0')}:${date
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

onShow(() => {
  void loadConversations().then(() => connectRealtime());
});

onHide(() => {
  realtimeClient.close();
});
</script>

<template>
  <view class="page">
    <view v-if="conversations.length" class="conversation-list">
      <view
        v-for="item in conversations"
        :key="item.id"
        class="conversation"
        @tap="openConversation(item)"
      >
        <view class="avatar">
          <text>{{ item.title.slice(0, 1) }}</text>
        </view>
        <view class="conversation-main">
          <view class="conversation-top">
            <view class="title-line">
              <text v-if="item.pinnedAt" class="tag">置顶</text>
              <text v-if="item.mutedAt" class="tag muted-tag">免扰</text>
              <text class="conversation-title">{{ item.title }}</text>
            </view>
            <text class="conversation-time">{{ formatTime(item.updatedAt) }}</text>
          </view>
          <view class="conversation-bottom">
            <text class="conversation-preview">{{ formatPreview(item) }}</text>
            <text v-if="item.unreadCount" class="badge">{{ item.unreadCount }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-else class="empty">
      <text class="empty-title">暂无会话</text>
      <text class="empty-desc">输入对方注册邮箱或手机号，就可以开始第一段聊天。</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f6f7fb;
}

.conversation-list {
  overflow: hidden;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.conversation {
  display: flex;
  align-items: center;
  min-height: 144rpx;
  padding: 22rpx;
  border-bottom: 1px solid #edf0f5;
}

.conversation:last-child {
  border-bottom: 0;
}

.avatar {
  display: flex;
  flex: 0 0 88rpx;
  align-items: center;
  justify-content: center;
  width: 88rpx;
  height: 88rpx;
  margin-right: 22rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 34rpx;
  font-weight: 700;
}

.conversation-main {
  min-width: 0;
  flex: 1;
}

.conversation-top,
.conversation-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
}

.conversation-title {
  overflow: hidden;
  color: #151922;
  font-size: 30rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-line {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
}

.tag {
  flex: 0 0 auto;
  margin-right: 8rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  background: #eef4ff;
  color: #2377ff;
  font-size: 20rpx;
}

.muted-tag {
  background: #f1f3f7;
  color: #687084;
}

.conversation-time {
  flex: 0 0 auto;
  margin-left: 16rpx;
  color: #8a92a6;
  font-size: 22rpx;
}

.conversation-preview {
  overflow: hidden;
  margin-top: 12rpx;
  color: #687084;
  font-size: 25rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  display: flex;
  flex: 0 0 34rpx;
  align-items: center;
  justify-content: center;
  width: 34rpx;
  height: 34rpx;
  margin-left: 16rpx;
  border-radius: 50%;
  background: #ff4d4f;
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 700;
}

.empty {
  padding: 56rpx 32rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
  text-align: center;
}

.empty-title {
  display: block;
  color: #151922;
  font-size: 32rpx;
  font-weight: 700;
}

.empty-desc {
  display: block;
  margin-top: 12rpx;
  color: #687084;
  font-size: 26rpx;
  line-height: 1.5;
}
</style>
