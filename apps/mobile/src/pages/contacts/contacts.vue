<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import type { ContactRequestSummary, ContactSummary } from '@echochat/shared';
import { contactsApi } from '../../services/contacts';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const contacts = ref<ContactSummary[]>([]);
const requests = ref<ContactRequestSummary[]>([]);
const account = ref('');
const requestMessage = ref('');
const keyword = ref('');
const sending = ref(false);
const handlingId = ref('');

const pendingIncomingRequests = computed(() =>
  requests.value.filter(
    (request) => request.direction === 'INCOMING' && request.status === 'PENDING',
  ),
);

const pendingOutgoingRequests = computed(() =>
  requests.value.filter(
    (request) => request.direction === 'OUTGOING' && request.status === 'PENDING',
  ),
);

const filteredContacts = computed(() => {
  const value = keyword.value.trim().toLowerCase();

  if (!value) {
    return contacts.value;
  }

  return contacts.value.filter((contact) => {
    const name = contact.remark || contact.user.nickname;
    const accountText = contact.user.email || contact.user.mobile || '';

    return `${name} ${accountText}`.toLowerCase().includes(value);
  });
});

onShow(() => {
  void loadData();
});

async function loadData() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  const [nextContacts, nextRequests] = await Promise.all([
    contactsApi.list(sessionStore.accessToken),
    contactsApi.requests(sessionStore.accessToken),
  ]);
  contacts.value = nextContacts;
  requests.value = nextRequests;
}

async function sendContactRequest() {
  const value = account.value.trim();

  if (!value) {
    uni.showToast({
      title: '请输入邮箱或手机号',
      icon: 'none',
    });
    return;
  }

  sending.value = true;

  try {
    await contactsApi.sendRequest(
      {
        account: value,
        message: requestMessage.value,
      },
      sessionStore.accessToken,
    );
    account.value = '';
    requestMessage.value = '';
    await loadData();
    uni.showToast({
      title: '申请已发送',
      icon: 'success',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '发送失败',
      icon: 'none',
    });
  } finally {
    sending.value = false;
  }
}

async function acceptRequest(request: ContactRequestSummary) {
  await handleRequest(
    request.id,
    () => contactsApi.acceptRequest(request.id, sessionStore.accessToken),
    '已通过',
  );
}

async function rejectRequest(request: ContactRequestSummary) {
  await handleRequest(
    request.id,
    () => contactsApi.rejectRequest(request.id, sessionStore.accessToken),
    '已拒绝',
  );
}

async function cancelRequest(request: ContactRequestSummary) {
  await handleRequest(
    request.id,
    () => contactsApi.cancelRequest(request.id, sessionStore.accessToken),
    '已撤回',
  );
}

async function handleRequest(
  requestId: string,
  action: () => Promise<ContactRequestSummary>,
  successTitle: string,
) {
  handlingId.value = requestId;

  try {
    await action();
    await loadData();
    uni.showToast({
      title: successTitle,
      icon: 'success',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '处理失败',
      icon: 'none',
    });
  } finally {
    handlingId.value = '';
  }
}

function openContact(contact: ContactSummary) {
  uni.navigateTo({
    url: `/pages/contact-detail/contact-detail?contactId=${contact.id}&nickname=${encodeURIComponent(
      contact.remark || contact.user.nickname,
    )}&account=${encodeURIComponent(contact.user.email || contact.user.mobile || '')}&remark=${encodeURIComponent(
      contact.remark || '',
    )}`,
  });
}
</script>

<template>
  <view class="page">
    <view class="adder">
      <input
        v-model="account"
        class="input"
        type="text"
        placeholder="输入邮箱或手机号发送好友申请"
        placeholder-class="placeholder"
      />
      <input
        v-model="requestMessage"
        class="input"
        maxlength="100"
        type="text"
        placeholder="验证消息，可不填"
        placeholder-class="placeholder"
      />
      <button
        class="primary-button"
        :loading="sending"
        :disabled="sending"
        @tap="sendContactRequest"
      >
        发送申请
      </button>
    </view>

    <view v-if="pendingIncomingRequests.length" class="panel">
      <view class="panel-head">
        <text class="panel-title">新的好友申请</text>
        <text class="muted">{{ pendingIncomingRequests.length }}</text>
      </view>
      <view v-for="request in pendingIncomingRequests" :key="request.id" class="request">
        <view class="avatar light">
          <text>{{ request.user.nickname.slice(0, 1) }}</text>
        </view>
        <view class="request-main">
          <text class="name">{{ request.user.nickname }}</text>
          <text class="account">{{ request.user.email || request.user.mobile }}</text>
          <text v-if="request.message" class="message">{{ request.message }}</text>
        </view>
        <view class="request-actions">
          <button
            class="mini secondary"
            :disabled="handlingId === request.id"
            @tap="rejectRequest(request)"
          >
            拒绝
          </button>
          <button
            class="mini"
            :loading="handlingId === request.id"
            :disabled="handlingId === request.id"
            @tap="acceptRequest(request)"
          >
            通过
          </button>
        </view>
      </view>
    </view>

    <view v-if="pendingOutgoingRequests.length" class="panel">
      <view class="panel-head">
        <text class="panel-title">待对方验证</text>
        <text class="muted">{{ pendingOutgoingRequests.length }}</text>
      </view>
      <view v-for="request in pendingOutgoingRequests" :key="request.id" class="request">
        <view class="avatar light">
          <text>{{ request.user.nickname.slice(0, 1) }}</text>
        </view>
        <view class="request-main">
          <text class="name">{{ request.user.nickname }}</text>
          <text class="account">{{ request.user.email || request.user.mobile }}</text>
        </view>
        <button
          class="mini secondary"
          :loading="handlingId === request.id"
          :disabled="handlingId === request.id"
          @tap="cancelRequest(request)"
        >
          撤回
        </button>
      </view>
    </view>

    <view class="search">
      <input
        v-model="keyword"
        class="input"
        type="text"
        placeholder="搜索联系人"
        placeholder-class="placeholder"
      />
    </view>

    <view v-if="filteredContacts.length" class="list">
      <view
        v-for="item in filteredContacts"
        :key="item.id"
        class="contact"
        @tap="openContact(item)"
      >
        <view class="avatar">
          <text>{{ (item.remark || item.user.nickname).slice(0, 1) }}</text>
        </view>
        <view class="main">
          <text class="name">{{ item.remark || item.user.nickname }}</text>
          <text class="account">{{ item.user.email || item.user.mobile }}</text>
        </view>
      </view>
    </view>

    <view v-else class="empty">
      <text class="empty-title">暂无联系人</text>
      <text class="empty-desc">发送好友申请，对方通过后就可以发起聊天。</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 24rpx;
  background: #f6f7fb;
}

.adder,
.search,
.panel {
  margin-bottom: 20rpx;
}

.adder {
  display: grid;
  gap: 16rpx;
}

.input {
  box-sizing: border-box;
  width: 100%;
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

.primary-button {
  height: 84rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 84rpx;
}

.primary-button::after,
.mini::after {
  border: 0;
}

.panel,
.list {
  overflow: hidden;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.panel {
  padding: 20rpx;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.panel-title {
  color: #151922;
  font-size: 30rpx;
  font-weight: 700;
}

.muted {
  color: #8a92a6;
  font-size: 24rpx;
}

.request,
.contact {
  display: flex;
  align-items: center;
  min-height: 132rpx;
  border-bottom: 1px solid #edf0f5;
}

.request:last-child,
.contact:last-child {
  border-bottom: 0;
}

.contact {
  padding: 22rpx;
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

.avatar.light {
  background: #eef4ff;
  color: #2377ff;
}

.main,
.request-main {
  min-width: 0;
  flex: 1;
}

.name,
.account,
.message {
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

.account,
.message {
  margin-top: 8rpx;
  color: #687084;
  font-size: 24rpx;
}

.message {
  color: #4f586b;
}

.request-actions {
  display: flex;
  gap: 10rpx;
  margin-left: 14rpx;
}

.mini {
  width: 88rpx;
  height: 60rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 24rpx;
  line-height: 60rpx;
}

.mini.secondary {
  border: 1px solid #d9deea;
  background: #ffffff;
  color: #4f586b;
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
