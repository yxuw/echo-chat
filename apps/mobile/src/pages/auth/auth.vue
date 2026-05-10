<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { APP_NAME } from '@echochat/shared';
import { authApi } from '../../services/auth';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const mode = ref<'login' | 'register'>('login');
const account = ref('');
const password = ref('');
const nickname = ref('');
const loading = ref(false);

const title = computed(() => (mode.value === 'login' ? '登录账号' : '创建账号'));
const actionText = computed(() => (mode.value === 'login' ? '登录' : '注册'));
const switchText = computed(() => (mode.value === 'login' ? '创建新账号' : '已有账号登录'));

onLoad(() => {
  sessionStore.hydrate();

  if (sessionStore.isAuthenticated) {
    uni.switchTab({
      url: '/pages/index/index',
    });
  }
});

function toggleMode() {
  mode.value = mode.value === 'login' ? 'register' : 'login';
}

async function submit() {
  if (!account.value.trim() || !password.value) {
    uni.showToast({
      title: '请输入账号和密码',
      icon: 'none',
    });
    return;
  }

  loading.value = true;

  try {
    const session =
      mode.value === 'login'
        ? await authApi.login({
            account: account.value,
            password: password.value,
          })
        : await authApi.register({
            account: account.value,
            password: password.value,
            nickname: nickname.value || undefined,
          });

    sessionStore.setSession(session);
    uni.switchTab({
      url: '/pages/index/index',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '操作失败',
      icon: 'none',
    });
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="brand">
      <text class="app-name">{{ APP_NAME }}</text>
      <text class="subtitle">保持联系，从一个可靠账号开始。</text>
    </view>

    <view class="panel">
      <view class="panel-header">
        <text class="title">{{ title }}</text>
        <button class="switch-button" @tap="toggleMode">{{ switchText }}</button>
      </view>

      <view class="form">
        <input
          v-model="account"
          class="input"
          type="text"
          placeholder="邮箱或手机号"
          placeholder-class="placeholder"
        />
        <input
          v-if="mode === 'register'"
          v-model="nickname"
          class="input"
          type="text"
          placeholder="昵称"
          placeholder-class="placeholder"
        />
        <input
          v-model="password"
          class="input"
          password
          placeholder="密码"
          placeholder-class="placeholder"
        />
      </view>

      <button class="primary-button" :loading="loading" :disabled="loading" @tap="submit">
        {{ actionText }}
      </button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 72rpx 32rpx 32rpx;
  background: #f6f7fb;
}

.brand {
  margin-bottom: 52rpx;
}

.app-name {
  display: block;
  color: #151922;
  font-size: 56rpx;
  font-weight: 800;
}

.subtitle {
  display: block;
  margin-top: 12rpx;
  color: #687084;
  font-size: 28rpx;
}

.panel {
  padding: 28rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28rpx;
}

.title {
  color: #151922;
  font-size: 36rpx;
  font-weight: 700;
}

.switch-button {
  margin: 0;
  padding: 0;
  background: transparent;
  color: #2377ff;
  font-size: 26rpx;
  line-height: 1.4;
}

.switch-button::after {
  border: 0;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.input {
  box-sizing: border-box;
  width: 100%;
  height: 92rpx;
  padding: 0 24rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #f9fafc;
  color: #151922;
  font-size: 28rpx;
}

.placeholder {
  color: #8a92a6;
}

.primary-button {
  height: 92rpx;
  margin-top: 28rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
}

.primary-button::after {
  border: 0;
}
</style>
