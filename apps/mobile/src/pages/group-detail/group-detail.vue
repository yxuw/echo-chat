<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import type {
  ContactSummary,
  ConversationDetail,
  ConversationMemberSummary,
} from '@echochat/shared';
import { contactsApi } from '../../services/contacts';
import { conversationsApi } from '../../services/conversations';
import { useSessionStore } from '../../stores/session';

const sessionStore = useSessionStore();
const conversationId = ref('');
const detail = ref<ConversationDetail>();
const contacts = ref<ContactSummary[]>([]);
const titleDraft = ref('');
const selectedMemberIds = ref<string[]>([]);
const loading = ref(false);
const saving = ref(false);
const leaving = ref(false);
const adding = ref(false);
const removingId = ref('');

const selfMember = computed(() => detail.value?.members.find((member) => member.isSelf));
const canManageMembers = computed(
  () => selfMember.value?.role === 'OWNER' || selfMember.value?.role === 'ADMIN',
);
const isOwner = computed(() => selfMember.value?.role === 'OWNER');
const candidateContacts = computed(() => {
  const memberIds = new Set(detail.value?.members.map((member) => member.user.id) ?? []);
  return contacts.value.filter((contact) => !memberIds.has(contact.user.id));
});

onLoad((query) => {
  conversationId.value = String(query?.conversationId || '');
  titleDraft.value = decodeURIComponent(String(query?.title || ''));
});

onShow(() => {
  void loadData();
});

async function loadData() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated || !conversationId.value) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  loading.value = true;

  try {
    const [nextDetail, nextContacts] = await Promise.all([
      conversationsApi.detail(conversationId.value, sessionStore.accessToken),
      contactsApi.list(sessionStore.accessToken),
    ]);
    detail.value = nextDetail;
    contacts.value = nextContacts;
    titleDraft.value = nextDetail.title;
    uni.setNavigationBarTitle({
      title: nextDetail.type === 'GROUP' ? '群资料' : '会话资料',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '加载失败',
      icon: 'none',
    });
  } finally {
    loading.value = false;
  }
}

async function saveTitle() {
  const title = titleDraft.value.trim();

  if (!title) {
    uni.showToast({
      title: '请输入群名称',
      icon: 'none',
    });
    return;
  }

  saving.value = true;

  try {
    const nextDetail = await conversationsApi.update(
      conversationId.value,
      {
        title,
      },
      sessionStore.accessToken,
    );
    detail.value = nextDetail;
    titleDraft.value = nextDetail.title;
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

async function updateSetting(type: 'pinned' | 'muted', value: boolean) {
  try {
    const summary = await conversationsApi.updateSettings(
      conversationId.value,
      {
        [type]: value,
      },
      sessionStore.accessToken,
    );

    if (detail.value) {
      detail.value = {
        ...detail.value,
        pinnedAt: summary.pinnedAt,
        mutedAt: summary.mutedAt,
      };
    }
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '设置失败',
      icon: 'none',
    });
  }
}

function toggleContact(contact: ContactSummary) {
  const userId = contact.user.id;

  if (selectedMemberIds.value.includes(userId)) {
    selectedMemberIds.value = selectedMemberIds.value.filter((id) => id !== userId);
    return;
  }

  selectedMemberIds.value = [...selectedMemberIds.value, userId];
}

async function addMembers() {
  if (!selectedMemberIds.value.length) {
    uni.showToast({
      title: '请选择联系人',
      icon: 'none',
    });
    return;
  }

  adding.value = true;

  try {
    detail.value = await conversationsApi.addMembers(
      conversationId.value,
      {
        memberUserIds: selectedMemberIds.value,
      },
      sessionStore.accessToken,
    );
    selectedMemberIds.value = [];
    await loadData();
    uni.showToast({
      title: '已邀请',
      icon: 'success',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '邀请失败',
      icon: 'none',
    });
  } finally {
    adding.value = false;
  }
}

function removeMember(member: ConversationMemberSummary) {
  uni.showModal({
    title: '移出群聊',
    content: `确定将 ${member.user.nickname} 移出群聊吗？`,
    confirmColor: '#e5484d',
    success: (result) => {
      if (result.confirm) {
        void confirmRemoveMember(member);
      }
    },
  });
}

async function confirmRemoveMember(member: ConversationMemberSummary) {
  removingId.value = member.user.id;

  try {
    await conversationsApi.removeMember(
      conversationId.value,
      member.user.id,
      sessionStore.accessToken,
    );
    await loadData();
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '移除失败',
      icon: 'none',
    });
  } finally {
    removingId.value = '';
  }
}

function manageMemberRole(member: ConversationMemberSummary) {
  if (!isOwner.value || member.isSelf) {
    return;
  }

  const itemList =
    member.role === 'ADMIN' ? ['取消管理员', '转让群主'] : ['设为管理员', '转让群主'];

  uni.showActionSheet({
    itemList,
    success: (result) => {
      const action = itemList[result.tapIndex];

      if (action === '设为管理员') {
        void updateMemberRole(member, 'ADMIN');
      }

      if (action === '取消管理员') {
        void updateMemberRole(member, 'MEMBER');
      }

      if (action === '转让群主') {
        uni.showModal({
          title: '转让群主',
          content: `确定将群主转让给 ${member.user.nickname} 吗？`,
          confirmColor: '#2377ff',
          success: (modalResult) => {
            if (modalResult.confirm) {
              void updateMemberRole(member, 'OWNER');
            }
          },
        });
      }
    },
  });
}

async function updateMemberRole(
  member: ConversationMemberSummary,
  role: ConversationMemberSummary['role'],
) {
  try {
    detail.value = await conversationsApi.updateMemberRole(
      conversationId.value,
      member.user.id,
      {
        role,
      },
      sessionStore.accessToken,
    );
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '设置失败',
      icon: 'none',
    });
  }
}

function leaveGroup() {
  uni.showModal({
    title: '退出群聊',
    content: '退出后将不再收到这个群聊的新消息。',
    confirmColor: '#e5484d',
    success: (result) => {
      if (result.confirm) {
        void confirmLeaveGroup();
      }
    },
  });
}

async function confirmLeaveGroup() {
  leaving.value = true;

  try {
    await conversationsApi.leave(conversationId.value, sessionStore.accessToken);
    uni.switchTab({
      url: '/pages/index/index',
    });
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '退出失败',
      icon: 'none',
    });
  } finally {
    leaving.value = false;
  }
}

function roleLabel(role: ConversationMemberSummary['role']) {
  if (role === 'OWNER') {
    return '群主';
  }

  if (role === 'ADMIN') {
    return '管理员';
  }

  return '成员';
}
</script>

<template>
  <view class="page">
    <view class="profile">
      <view class="avatar">
        <text>{{ detail?.title.slice(0, 1) || '群' }}</text>
      </view>
      <view class="info">
        <text class="name">{{ detail?.title || titleDraft || '群聊' }}</text>
        <text class="meta">{{ detail?.memberCount || 0 }} 位成员</text>
      </view>
    </view>

    <view class="panel">
      <view class="setting-row">
        <text>置顶聊天</text>
        <switch
          :checked="Boolean(detail?.pinnedAt)"
          color="#2377ff"
          @change="updateSetting('pinned', $event.detail.value)"
        />
      </view>
      <view class="setting-row">
        <text>消息免打扰</text>
        <switch
          :checked="Boolean(detail?.mutedAt)"
          color="#2377ff"
          @change="updateSetting('muted', $event.detail.value)"
        />
      </view>
    </view>

    <view class="panel">
      <text class="label">群名称</text>
      <input
        v-model="titleDraft"
        class="input"
        maxlength="32"
        placeholder="请输入群名称"
        placeholder-class="placeholder"
        type="text"
      />
      <button class="secondary" :loading="saving" :disabled="saving || loading" @tap="saveTitle">
        保存群名称
      </button>
    </view>

    <view v-if="canManageMembers && candidateContacts.length" class="panel">
      <view class="panel-head">
        <text class="panel-title">邀请联系人</text>
        <text class="muted">{{ selectedMemberIds.length }}</text>
      </view>
      <view
        v-for="contact in candidateContacts"
        :key="contact.id"
        class="member"
        @tap="toggleContact(contact)"
      >
        <view class="member-avatar">
          <text>{{ (contact.remark || contact.user.nickname).slice(0, 1) }}</text>
        </view>
        <view class="member-info">
          <text class="member-name">{{ contact.remark || contact.user.nickname }}</text>
        </view>
        <view :class="['checkbox', { checked: selectedMemberIds.includes(contact.user.id) }]">
          <text v-if="selectedMemberIds.includes(contact.user.id)">✓</text>
        </view>
      </view>
      <button class="secondary" :loading="adding" :disabled="adding" @tap="addMembers">
        邀请入群
      </button>
    </view>

    <view class="panel">
      <view class="panel-head">
        <text class="panel-title">群成员</text>
        <text class="muted">{{ detail?.memberCount || 0 }}</text>
      </view>
      <view v-for="member in detail?.members" :key="member.id" class="member">
        <view class="member-avatar">
          <text>{{ member.user.nickname.slice(0, 1) }}</text>
        </view>
        <view class="member-info">
          <text class="member-name">
            {{ member.user.nickname }}{{ member.isSelf ? '（我）' : '' }}
          </text>
          <text class="member-role">{{ roleLabel(member.role) }}</text>
        </view>
        <button
          v-if="canManageMembers && !member.isSelf && member.role !== 'OWNER'"
          class="remove"
          :loading="removingId === member.user.id"
          :disabled="removingId === member.user.id"
          @tap="removeMember(member)"
        >
          移出
        </button>
        <button
          v-if="isOwner && !member.isSelf"
          class="remove manage"
          @tap="manageMemberRole(member)"
        >
          权限
        </button>
      </view>
    </view>

    <button class="danger" :loading="leaving" :disabled="leaving || loading" @tap="leaveGroup">
      退出群聊
    </button>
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
.meta {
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

.meta {
  margin-top: 10rpx;
  color: #687084;
  font-size: 25rpx;
}

.panel {
  margin-top: 20rpx;
  padding: 24rpx;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 86rpx;
  border-bottom: 1px solid #edf0f5;
  color: #151922;
  font-size: 28rpx;
}

.setting-row:last-child {
  border-bottom: 0;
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

.secondary,
.danger,
.remove {
  font-weight: 700;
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

.panel-head,
.member {
  display: flex;
  align-items: center;
}

.panel-head {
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

.member {
  min-height: 92rpx;
  border-bottom: 1px solid #edf0f5;
}

.member:last-child {
  border-bottom: 0;
}

.member-avatar {
  display: flex;
  flex: 0 0 64rpx;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  margin-right: 18rpx;
  border-radius: 8rpx;
  background: #eef4ff;
  color: #2377ff;
  font-size: 26rpx;
  font-weight: 700;
}

.member-info {
  min-width: 0;
  flex: 1;
}

.member-name,
.member-role {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-name {
  color: #151922;
  font-size: 28rpx;
}

.member-role {
  margin-top: 6rpx;
  color: #8a92a6;
  font-size: 22rpx;
}

.checkbox {
  display: flex;
  flex: 0 0 44rpx;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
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

.remove {
  width: 92rpx;
  height: 58rpx;
  margin: 0 0 0 10rpx;
  border-radius: 8rpx;
  background: #fff5f5;
  color: #e5484d;
  font-size: 24rpx;
  line-height: 58rpx;
}

.remove::after {
  border: 0;
}

.manage {
  background: #f4f7ff;
  color: #2377ff;
}

.danger {
  height: 92rpx;
  margin-top: 28rpx;
  border-radius: 8rpx;
  background: #ffffff;
  color: #e5484d;
  font-size: 30rpx;
}

.danger::after {
  border-color: #ffd7d7;
}
</style>
