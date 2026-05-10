<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type { ContactSummary } from '@echochat/shared';
import { contactsApi } from '../../services/contacts';
import { conversationsApi } from '../../services/conversations';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const contacts = ref<ContactSummary[]>([]);
const keyword = ref('');
const title = ref('');
const selectedIds = ref<string[]>([]);
const creating = ref(false);

const filteredContacts = computed(() => {
  const value = keyword.value.trim().toLowerCase();

  if (!value) {
    return contacts.value;
  }

  return contacts.value.filter((contact) => {
    const name = contact.remark || contact.user.nickname;
    const account = contact.user.email || contact.user.mobile || '';

    return `${name} ${account}`.toLowerCase().includes(value);
  });
});

const selectedCount = computed(() => selectedIds.value.length);

onShow(() => {
  void loadContacts();
});

async function loadContacts() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  contacts.value = await contactsApi.list(sessionStore.accessToken);
}

function isSelected(userId: string) {
  return selectedIds.value.includes(userId);
}

function toggleContact(contact: ContactSummary) {
  const userId = contact.user.id;

  if (isSelected(userId)) {
    selectedIds.value = selectedIds.value.filter((id) => id !== userId);
    return;
  }

  selectedIds.value = [...selectedIds.value, userId];
}

async function createGroup() {
  if (!selectedIds.value.length) {
    uni.showToast({
      title: '请选择联系人',
      icon: 'none',
    });
    return;
  }

  creating.value = true;

  try {
    const conversation = await conversationsApi.createGroup(
      {
        title: title.value.trim() || undefined,
        memberUserIds: selectedIds.value,
      },
      sessionStore.accessToken,
    );

    uni.redirectTo({
      url: `/pages/chat/chat?conversationId=${conversation.id}&title=${encodeURIComponent(
        conversation.title,
      )}&type=${conversation.type}`,
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '创建失败',
      icon: 'none',
    });
  } finally {
    creating.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="form">
      <input
        v-model="title"
        class="input"
        maxlength="32"
        placeholder="群名称，可不填"
        placeholder-class="placeholder"
        type="text"
      />
      <input
        v-model="keyword"
        class="input"
        placeholder="搜索联系人"
        placeholder-class="placeholder"
        type="text"
      />
    </view>

    <view v-if="filteredContacts.length" class="list">
      <view
        v-for="item in filteredContacts"
        :key="item.id"
        class="contact"
        @tap="toggleContact(item)"
      >
        <view class="avatar">
          <text>{{ (item.remark || item.user.nickname).slice(0, 1) }}</text>
        </view>
        <view class="main">
          <text class="name">{{ item.remark || item.user.nickname }}</text>
          <text class="account">{{ item.user.email || item.user.mobile }}</text>
        </view>
        <view :class="['checkbox', { checked: isSelected(item.user.id) }]">
          <text v-if="isSelected(item.user.id)">✓</text>
        </view>
      </view>
    </view>

    <view v-else class="empty">
      <text class="empty-title">暂无联系人</text>
      <text class="empty-desc">先添加联系人，再创建群聊。</text>
    </view>

    <view class="footer">
      <button class="create-button" :loading="creating" :disabled="creating" @tap="createGroup">
        创建群聊{{ selectedCount ? `（${selectedCount}）` : '' }}
      </button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx 24rpx 140rpx;
  background: #f6f7fb;
}

.form {
  display: grid;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.input {
  box-sizing: border-box;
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

.list {
  overflow: hidden;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.contact {
  display: flex;
  align-items: center;
  min-height: 132rpx;
  padding: 22rpx;
  border-bottom: 1px solid #edf0f5;
}

.contact:last-child {
  border-bottom: 0;
}

.avatar {
  display: flex;
  flex: 0 0 84rpx;
  align-items: center;
  justify-content: center;
  width: 84rpx;
  height: 84rpx;
  margin-right: 22rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 700;
}

.main {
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
  font-size: 30rpx;
  font-weight: 600;
}

.account {
  margin-top: 10rpx;
  color: #687084;
  font-size: 24rpx;
}

.checkbox {
  display: flex;
  flex: 0 0 44rpx;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
  margin-left: 18rpx;
  border: 1px solid #c9d1df;
  border-radius: 50%;
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
}

.checkbox.checked {
  border-color: #2377ff;
  background: #2377ff;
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

.footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1px solid #e5e8ef;
  background: #ffffff;
}

.create-button {
  height: 88rpx;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.create-button::after {
  border: 0;
}
</style>
