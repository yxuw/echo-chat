<script setup lang="ts">
import { computed, ref } from 'vue';
import { APP_NAME } from '@echochat/shared';

const conversations = ref([
  {
    id: 'system',
    title: '系统消息',
    preview: '工程骨架已创建，下一步接入账号系统。',
    time: '现在',
    unread: 1,
  },
  {
    id: 'team',
    title: 'EchoChat 开发组',
    preview: '后端、数据库和移动端目录已经分开管理。',
    time: '今天',
    unread: 0,
  },
]);

const unreadTotal = computed(() =>
  conversations.value.reduce((total, conversation) => total + conversation.unread, 0),
);
</script>

<template>
  <view class="page">
    <view class="header">
      <view>
        <text class="app-name">{{ APP_NAME }}</text>
        <text class="subtitle">即时通讯工作台</text>
      </view>
      <view class="status">
        <text class="status-dot" />
        <text>在线</text>
      </view>
    </view>

    <view class="search">
      <text class="search-icon">⌕</text>
      <text class="search-placeholder">搜索联系人或消息</text>
    </view>

    <view class="summary">
      <view>
        <text class="summary-value">{{ conversations.length }}</text>
        <text class="summary-label">会话</text>
      </view>
      <view>
        <text class="summary-value">{{ unreadTotal }}</text>
        <text class="summary-label">未读</text>
      </view>
      <view>
        <text class="summary-value">MVP</text>
        <text class="summary-label">阶段</text>
      </view>
    </view>

    <view class="section-title">最近会话</view>

    <view class="conversation-list">
      <view v-for="item in conversations" :key="item.id" class="conversation">
        <view class="avatar">
          <text>{{ item.title.slice(0, 1) }}</text>
        </view>
        <view class="conversation-main">
          <view class="conversation-top">
            <text class="conversation-title">{{ item.title }}</text>
            <text class="conversation-time">{{ item.time }}</text>
          </view>
          <view class="conversation-bottom">
            <text class="conversation-preview">{{ item.preview }}</text>
            <text v-if="item.unread" class="badge">{{ item.unread }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 32rpx 28rpx;
  background: #f6f7fb;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28rpx;
}

.app-name {
  display: block;
  color: #151922;
  font-size: 44rpx;
  font-weight: 700;
}

.subtitle {
  display: block;
  margin-top: 8rpx;
  color: #687084;
  font-size: 24rpx;
}

.status {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: #18a058;
  font-size: 24rpx;
}

.status-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #18a058;
}

.search {
  display: flex;
  align-items: center;
  height: 88rpx;
  padding: 0 28rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.search-icon {
  margin-right: 16rpx;
  color: #2377ff;
  font-size: 34rpx;
  line-height: 1;
}

.search-placeholder {
  color: #8a92a6;
  font-size: 28rpx;
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
  margin: 28rpx 0;
}

.summary > view {
  min-height: 116rpx;
  padding: 20rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.summary-value {
  display: block;
  color: #151922;
  font-size: 34rpx;
  font-weight: 700;
}

.summary-label {
  display: block;
  margin-top: 8rpx;
  color: #687084;
  font-size: 22rpx;
}

.section-title {
  margin: 12rpx 0 16rpx;
  color: #151922;
  font-size: 30rpx;
  font-weight: 700;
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
</style>
