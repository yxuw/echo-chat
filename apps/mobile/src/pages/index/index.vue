<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type { ConversationSummary } from '@echochat/shared';
import { authApi } from '../../services/auth';
import { conversationsApi } from '../../services/conversations';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const conversations = ref<ConversationSummary[]>([]);
const targetAccount = ref('');
const loading = ref(false);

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

  conversations.value = await conversationsApi.list(sessionStore.accessToken);
}

async function startDirectConversation() {
  const account = targetAccount.value.trim();

  if (!account) {
    uni.showToast({
      title: '请输入对方账号',
      icon: 'none',
    });
    return;
  }

  loading.value = true;

  try {
    const conversation = await conversationsApi.createDirect({ account }, sessionStore.accessToken);
    targetAccount.value = '';
    await loadConversations();
    openConversation(conversation);
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '无法创建会话',
      icon: 'none',
    });
  } finally {
    loading.value = false;
  }
}

function openConversation(conversation: ConversationSummary) {
  uni.navigateTo({
    url: `/pages/chat/chat?conversationId=${conversation.id}&title=${encodeURIComponent(
      conversation.title,
    )}`,
  });
}

function formatPreview(conversation: ConversationSummary) {
  return conversation.lastMessage?.content.text || '还没有消息，打个招呼吧。';
}

function formatTime(value: string) {
  const date = new Date(value);
  return `${date.getHours().toString().padStart(2, '0')}:${date
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

onShow(() => {
  void loadConversations();
});
</script>

<template>
  <view class="page">
    <view class="starter">
      <input
        v-model="targetAccount"
        class="starter-input"
        type="text"
        placeholder="输入邮箱或手机号开始聊天"
        placeholder-class="placeholder"
      />
      <button class="starter-button" :loading="loading" :disabled="loading" @tap="startDirectConversation">
        发起
      </button>
    </view>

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
            <text class="conversation-title">{{ item.title }}</text>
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

.starter {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.starter-input {
  box-sizing: border-box;
  flex: 1;
  height: 84rpx;
  padding: 0 22rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
  color: #151922;
  font-size: 27rpx;
}

.placeholder {
  color: #8a92a6;
}

.starter-button {
  width: 136rpx;
  height: 84rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 84rpx;
}

.starter-button::after {
  border: 0;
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
