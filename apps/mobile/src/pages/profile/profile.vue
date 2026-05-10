<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { authApi } from '../../services/auth';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const displayAccount = computed(
  () => sessionStore.user?.email || sessionStore.user?.mobile || '未绑定账号',
);

async function ensureSession() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  try {
    const user = await authApi.me(sessionStore.accessToken);
    sessionStore.user = user;
  } catch {
    sessionStore.clearSession();
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
  }
}

async function logout() {
  try {
    if (sessionStore.accessToken && sessionStore.refreshToken) {
      await authApi.logout(sessionStore.refreshToken, sessionStore.accessToken);
    }
  } finally {
    sessionStore.clearSession();
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
  }
}

onShow(() => {
  void ensureSession();
});
</script>

<template>
  <view class="page">
    <view class="profile">
      <view class="avatar">
        <text>{{ sessionStore.user?.nickname?.slice(0, 1) || '我' }}</text>
      </view>
      <view class="info">
        <text class="nickname">{{ sessionStore.user?.nickname || '未登录' }}</text>
        <text class="account">{{ displayAccount }}</text>
      </view>
    </view>

    <view class="list">
      <view class="row">
        <text>账号资料</text>
        <text class="muted">已接入</text>
      </view>
      <view class="row">
        <text>消息设置</text>
        <text class="muted">即将接入</text>
      </view>
      <view class="row">
        <text>关于 EchoChat</text>
        <text class="muted">0.1.0</text>
      </view>
    </view>

    <button class="logout" @tap="logout">退出登录</button>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f6f7fb;
}

.profile {
  display: flex;
  align-items: center;
  padding: 28rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.avatar {
  display: flex;
  flex: 0 0 104rpx;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  margin-right: 24rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 40rpx;
  font-weight: 700;
}

.info {
  min-width: 0;
  flex: 1;
}

.nickname {
  display: block;
  overflow: hidden;
  color: #151922;
  font-size: 34rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account {
  display: block;
  overflow: hidden;
  margin-top: 10rpx;
  color: #687084;
  font-size: 25rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list {
  overflow: hidden;
  margin-top: 20rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 96rpx;
  padding: 0 24rpx;
  border-bottom: 1px solid #edf0f5;
  color: #151922;
  font-size: 28rpx;
}

.row:last-child {
  border-bottom: 0;
}

.muted {
  color: #8a92a6;
  font-size: 24rpx;
}

.logout {
  height: 92rpx;
  margin-top: 28rpx;
  border-radius: 8rpx;
  background: #ffffff;
  color: #e5484d;
  font-size: 30rpx;
  font-weight: 700;
}

.logout::after {
  border-color: #ffd7d7;
}
</style>
