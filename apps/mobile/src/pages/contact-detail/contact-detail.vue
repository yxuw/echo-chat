<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { contactsApi } from '../../services/contacts';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const contactId = ref('');
const nickname = ref('');
const account = ref('');
const remark = ref('');
const loading = ref(false);
const saving = ref(false);

onLoad((query) => {
  contactId.value = String(query?.contactId || '');
  nickname.value = decodeURIComponent(String(query?.nickname || '联系人'));
  account.value = decodeURIComponent(String(query?.account || ''));
  remark.value = decodeURIComponent(String(query?.remark || ''));
});

async function startChat() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated || !contactId.value) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  loading.value = true;

  try {
    const conversation = await contactsApi.createConversation(
      contactId.value,
      sessionStore.accessToken,
    );
    uni.navigateTo({
      url: `/pages/chat/chat?conversationId=${conversation.id}&title=${encodeURIComponent(
        conversation.title,
      )}`,
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '无法发起聊天',
      icon: 'none',
    });
  } finally {
    loading.value = false;
  }
}

async function saveRemark() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated || !contactId.value) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  saving.value = true;

  try {
    const contact = await contactsApi.update(
      contactId.value,
      {
        remark: remark.value,
      },
      sessionStore.accessToken,
    );
    nickname.value = contact.remark || contact.user.nickname;
    remark.value = contact.remark || '';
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

function removeContact() {
  uni.showModal({
    title: '删除联系人',
    content: '删除后仍会保留已有聊天记录。',
    confirmColor: '#e5484d',
    success: (result) => {
      if (result.confirm) {
        void confirmRemoveContact();
      }
    },
  });
}

async function confirmRemoveContact() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated || !contactId.value) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  try {
    await contactsApi.remove(contactId.value, sessionStore.accessToken);
    uni.navigateBack();
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '删除失败',
      icon: 'none',
    });
  }
}
</script>

<template>
  <view class="page">
    <view class="profile">
      <view class="avatar">
        <text>{{ nickname.slice(0, 1) }}</text>
      </view>
      <view class="info">
        <text class="name">{{ nickname }}</text>
        <text class="account">{{ account || '未显示账号' }}</text>
      </view>
    </view>

    <view class="panel">
      <text class="label">备注</text>
      <input
        v-model="remark"
        class="input"
        type="text"
        placeholder="设置备注"
        placeholder-class="placeholder"
      />
      <button class="secondary" :loading="saving" :disabled="saving" @tap="saveRemark">
        保存备注
      </button>
    </view>

    <button class="primary" :loading="loading" :disabled="loading" @tap="startChat">发消息</button>
    <button class="danger" @tap="removeContact">删除联系人</button>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f6f7fb;
}

.profile,
.panel {
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.profile {
  display: flex;
  align-items: center;
  padding: 28rpx;
}

.avatar {
  display: flex;
  flex: 0 0 108rpx;
  align-items: center;
  justify-content: center;
  width: 108rpx;
  height: 108rpx;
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

.name,
.account {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.name {
  color: #151922;
  font-size: 34rpx;
  font-weight: 700;
}

.account {
  margin-top: 10rpx;
  color: #687084;
  font-size: 25rpx;
}

.panel {
  margin-top: 20rpx;
  padding: 24rpx;
}

.label {
  display: block;
  margin-bottom: 12rpx;
  color: #687084;
  font-size: 24rpx;
}

.input {
  box-sizing: border-box;
  width: 100%;
  height: 84rpx;
  padding: 0 22rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #f9fafc;
  color: #151922;
  font-size: 27rpx;
}

.placeholder {
  color: #8a92a6;
}

.primary,
.secondary,
.danger {
  font-weight: 700;
}

.primary {
  height: 92rpx;
  margin-top: 28rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 30rpx;
}

.primary::after {
  border: 0;
}

.secondary {
  height: 84rpx;
  margin-top: 20rpx;
  border-radius: 8rpx;
  background: #ffffff;
  color: #2377ff;
  font-size: 28rpx;
}

.secondary::after {
  border-color: #d7e5ff;
}

.danger {
  height: 92rpx;
  margin-top: 20rpx;
  border-radius: 8rpx;
  background: #ffffff;
  color: #e5484d;
  font-size: 30rpx;
}

.danger::after {
  border-color: #ffd7d7;
}
</style>
