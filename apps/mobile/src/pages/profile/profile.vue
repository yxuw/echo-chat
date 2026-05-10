<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { authApi } from '../../services/auth';
import { uploadsApi } from '../../services/uploads';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const editVisible = ref(false);
const nicknameDraft = ref('');
const saving = ref(false);
const uploadingAvatar = ref(false);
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
    sessionStore.updateUser(user);
    nicknameDraft.value = user.nickname;
  } catch {
    sessionStore.clearSession();
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
  }
}

function beginEdit() {
  nicknameDraft.value = sessionStore.user?.nickname || '';
  editVisible.value = true;
}

function cancelEdit() {
  nicknameDraft.value = sessionStore.user?.nickname || '';
  editVisible.value = false;
}

function chooseAvatar() {
  if (uploadingAvatar.value) {
    return;
  }

  uni.chooseImage({
    count: 1,
    success: (result) => {
      const filePath = result.tempFilePaths[0];

      if (filePath) {
        void uploadAvatar(filePath);
      }
    },
  });
}

async function uploadAvatar(filePath: string) {
  uploadingAvatar.value = true;

  try {
    const asset = await uploadsApi.upload(filePath, sessionStore.accessToken);
    const user = await authApi.updateMe(
      {
        avatarUrl: asset.url,
      },
      sessionStore.accessToken,
    );
    sessionStore.updateUser(user);
    uni.showToast({
      title: '头像已更新',
      icon: 'success',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '上传失败',
      icon: 'none',
    });
  } finally {
    uploadingAvatar.value = false;
  }
}

async function saveProfile() {
  const nickname = nicknameDraft.value.trim();

  if (!nickname) {
    uni.showToast({
      title: '请输入昵称',
      icon: 'none',
    });
    return;
  }

  if (nickname.length > 32) {
    uni.showToast({
      title: '昵称最多 32 个字符',
      icon: 'none',
    });
    return;
  }

  saving.value = true;
  try {
    const user = await authApi.updateMe({ nickname }, sessionStore.accessToken);
    sessionStore.updateUser(user);
    editVisible.value = false;
    uni.showToast({
      title: '已保存',
      icon: 'success',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '保存失败',
      icon: 'none',
    });
  } finally {
    saving.value = false;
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
      <view class="avatar" @tap="chooseAvatar">
        <image
          v-if="sessionStore.user?.avatarUrl"
          class="avatar-image"
          :src="sessionStore.user.avatarUrl"
          mode="aspectFill"
        />
        <text v-else>{{ sessionStore.user?.nickname?.slice(0, 1) || '我' }}</text>
      </view>
      <view class="info">
        <text class="nickname">{{ sessionStore.user?.nickname || '未登录' }}</text>
        <text class="account">{{ displayAccount }}</text>
        <text class="hint">{{ uploadingAvatar ? '头像上传中' : '点击头像更换' }}</text>
      </view>
    </view>

    <view class="list">
      <view class="row" @tap="beginEdit">
        <text>账号资料</text>
        <text class="muted">修改昵称</text>
      </view>
      <view class="row">
        <text>消息设置</text>
        <text class="muted">已接入会话免打扰</text>
      </view>
      <view class="row">
        <text>关于 EchoChat</text>
        <text class="muted">0.1.0</text>
      </view>
    </view>

    <view v-if="editVisible" class="edit-panel">
      <text class="edit-title">账号资料</text>
      <text class="field-label">昵称</text>
      <input
        v-model="nicknameDraft"
        class="input"
        maxlength="32"
        placeholder="请输入昵称"
        type="text"
      />
      <view class="actions">
        <button class="secondary" :disabled="saving" @tap="cancelEdit">取消</button>
        <button class="primary" :loading="saving" :disabled="saving" @tap="saveProfile">
          保存
        </button>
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
  overflow: hidden;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 40rpx;
  font-weight: 700;
}

.avatar-image {
  width: 104rpx;
  height: 104rpx;
}

.info {
  min-width: 0;
  flex: 1;
}

.nickname,
.account,
.hint {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nickname {
  color: #151922;
  font-size: 34rpx;
  font-weight: 700;
}

.account {
  margin-top: 10rpx;
  color: #687084;
  font-size: 25rpx;
}

.hint {
  margin-top: 8rpx;
  color: #8a92a6;
  font-size: 22rpx;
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

.edit-panel {
  margin-top: 20rpx;
  padding: 24rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.edit-title {
  display: block;
  color: #151922;
  font-size: 30rpx;
  font-weight: 700;
}

.field-label {
  display: block;
  margin-top: 22rpx;
  color: #687084;
  font-size: 24rpx;
}

.input {
  height: 82rpx;
  margin-top: 10rpx;
  padding: 0 20rpx;
  border: 1px solid #d9deea;
  border-radius: 8rpx;
  background: #f9fafc;
  color: #151922;
  font-size: 28rpx;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  margin-top: 22rpx;
}

.secondary,
.primary {
  height: 82rpx;
  border-radius: 8rpx;
  font-size: 28rpx;
  font-weight: 700;
}

.secondary {
  background: #ffffff;
  color: #4f586b;
}

.secondary::after {
  border-color: #d9deea;
}

.primary {
  background: #2377ff;
  color: #ffffff;
}

.primary::after {
  border: 0;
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
