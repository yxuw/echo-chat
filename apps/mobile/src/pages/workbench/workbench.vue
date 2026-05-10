<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();

onShow(() => {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
  }
});

function openContacts() {
  uni.navigateTo({
    url: '/pages/contacts/contacts',
  });
}

function openCreateGroup() {
  uni.navigateTo({
    url: '/pages/create-group/create-group',
  });
}
</script>

<template>
  <view class="page">
    <view class="section">
      <text class="title">工作台</text>
      <text class="description">好友、群聊、文件和通知能力会在后续阶段接入这里。</text>
    </view>

    <view class="grid">
      <view class="item" @tap="openContacts">
        <text class="item-title">联系人</text>
        <text class="item-desc">管理联系人</text>
      </view>
      <view class="item" @tap="openCreateGroup">
        <text class="item-title">群聊</text>
        <text class="item-desc">创建群聊</text>
      </view>
      <view class="item">
        <text class="item-title">文件</text>
        <text class="item-desc">即将接入</text>
      </view>
      <view class="item">
        <text class="item-title">通知</text>
        <text class="item-desc">即将接入</text>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f6f7fb;
}

.section {
  padding: 24rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.title {
  display: block;
  color: #151922;
  font-size: 34rpx;
  font-weight: 700;
}

.description {
  display: block;
  margin-top: 10rpx;
  color: #687084;
  font-size: 26rpx;
  line-height: 1.5;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
  margin-top: 20rpx;
}

.item {
  min-height: 132rpx;
  padding: 22rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.item-title {
  display: block;
  color: #151922;
  font-size: 30rpx;
  font-weight: 600;
}

.item-desc {
  display: block;
  margin-top: 10rpx;
  color: #8a92a6;
  font-size: 24rpx;
}
</style>
