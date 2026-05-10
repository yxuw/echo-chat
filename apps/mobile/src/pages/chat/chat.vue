<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import type { ChatMessage, MessageContent, UploadedAsset } from '@echochat/shared';
import { conversationsApi, type SendMessagePayload } from '../../services/conversations';
import { RealtimeClient } from '../../services/realtime';
import { uploadsApi } from '../../services/uploads';
import { useSessionStore } from '../../stores/session';

type LocalChatMessage = ChatMessage & {
  deliveryState?: 'sending' | 'sent' | 'failed';
};

const sessionStore = useSessionStore();
const conversationId = ref('');
const conversationTitle = ref('');
const conversationType = ref('');
const messages = ref<LocalChatMessage[]>([]);
const draft = ref('');
const hasMore = ref(false);
const loadingOlder = ref(false);
const sendingMedia = ref(false);
const scrollIntoView = ref('');
const realtimeClient = new RealtimeClient();

onLoad((query) => {
  conversationId.value = String(query?.conversationId || '');
  const title = decodeURIComponent(String(query?.title || '聊天'));
  conversationTitle.value = title;
  conversationType.value = String(query?.type || '');

  uni.setNavigationBarTitle({
    title,
  });

  void initializeChat();
});

onUnload(() => {
  realtimeClient.close();
});

async function initializeChat() {
  await loadMessages();
  connectRealtime();
}

async function loadMessages() {
  sessionStore.hydrate();

  if (!sessionStore.isAuthenticated || !conversationId.value) {
    uni.reLaunch({
      url: '/pages/auth/auth',
    });
    return;
  }

  const page = await conversationsApi.messages(conversationId.value, sessionStore.accessToken, {
    limit: 30,
  });

  messages.value = page.items as LocalChatMessage[];
  hasMore.value = page.hasMore;
  await scrollToBottom();
}

async function loadOlderMessages() {
  if (!hasMore.value || loadingOlder.value || !messages.value.length) {
    return;
  }

  loadingOlder.value = true;

  try {
    const page = await conversationsApi.messages(conversationId.value, sessionStore.accessToken, {
      beforeSentAt: messages.value[0].sentAt,
      limit: 30,
    });

    messages.value = [...(page.items as LocalChatMessage[]), ...messages.value];
    hasMore.value = page.hasMore;
  } finally {
    loadingOlder.value = false;
  }
}

async function syncMissingMessages() {
  const lastMessage = messages.value[messages.value.length - 1];

  if (!lastMessage) {
    await loadMessages();
    return;
  }

  const page = await conversationsApi.messages(conversationId.value, sessionStore.accessToken, {
    afterSentAt: lastMessage.sentAt,
    limit: 100,
  });

  appendUniqueMessages(page.items as LocalChatMessage[]);
  acknowledgeCurrentConversation();
  await scrollToBottom();
}

function connectRealtime() {
  if (!sessionStore.accessToken) {
    return;
  }

  realtimeClient.connect({
    token: sessionStore.accessToken,
    onOpen: () => {
      void syncMissingMessages();
    },
    onMessage: (message) => {
      if (message.event === 'message.updated') {
        updateExistingMessage(message.payload);
        return;
      }

      if (message.event !== 'message.created') {
        return;
      }

      realtimeClient.send({
        event: 'message.delivered',
        payload: {
          messageId: message.payload.id,
        },
      });

      if (message.payload.conversationId !== conversationId.value) {
        return;
      }

      appendUniqueMessages([message.payload]);
      acknowledgeCurrentConversation();
      void scrollToBottom();
    },
  });
}

function appendUniqueMessages(nextMessages: LocalChatMessage[]) {
  for (const message of nextMessages) {
    if (!messages.value.some((item) => item.id === message.id)) {
      messages.value.push(message);
    }
  }
}

function updateExistingMessage(message: ChatMessage) {
  const index = messages.value.findIndex((item) => item.id === message.id);

  if (index === -1) {
    return;
  }

  messages.value.splice(index, 1, message);
}

function acknowledgeCurrentConversation() {
  const lastMessage = messages.value[messages.value.length - 1];

  if (!conversationId.value || !lastMessage || lastMessage.isMine) {
    return;
  }

  realtimeClient.send({
    event: 'message.read',
    payload: {
      conversationId: conversationId.value,
      messageId: lastMessage.id,
    },
  });
}

async function sendMessage() {
  const text = draft.value.trim();

  if (!text) {
    return;
  }

  await sendPayload(
    {
      type: 'TEXT',
      text,
    },
    {
      text,
    },
  );
  draft.value = '';
}

async function chooseImage() {
  if (sendingMedia.value) {
    return;
  }

  uni.chooseImage({
    count: 1,
    success: (result) => {
      const filePath = result.tempFilePaths[0];

      if (filePath) {
        void sendUploadedFile(filePath, 'IMAGE');
      }
    },
  });
}

function chooseFile() {
  if (sendingMedia.value) {
    return;
  }

  const chooseFileApi = (
    uni as unknown as {
      chooseFile?: (options: {
        count: number;
        success: (result: { tempFiles: Array<{ path: string; name?: string }> }) => void;
      }) => void;
    }
  ).chooseFile;

  if (!chooseFileApi) {
    uni.showToast({
      title: '当前环境不支持选择文件',
      icon: 'none',
    });
    return;
  }

  chooseFileApi({
    count: 1,
    success: (result) => {
      const file = result.tempFiles[0];

      if (file?.path) {
        void sendUploadedFile(file.path, 'FILE');
      }
    },
  });
}

async function sendUploadedFile(filePath: string, mediaType: 'IMAGE' | 'FILE') {
  sendingMedia.value = true;

  try {
    const asset = await uploadsApi.upload(filePath, sessionStore.accessToken);
    const type = mediaType === 'IMAGE' ? 'IMAGE' : inferMessageType(asset);
    await sendPayload(
      {
        type,
        url: asset.url,
        fileName: asset.originalName || asset.fileName,
        mimeType: asset.mimeType,
        size: asset.size,
      },
      {
        url: asset.url,
        fileName: asset.originalName || asset.fileName,
        mimeType: asset.mimeType,
        size: asset.size,
      },
    );
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '上传失败',
      icon: 'none',
    });
  } finally {
    sendingMedia.value = false;
  }
}

function inferMessageType(asset: UploadedAsset): 'IMAGE' | 'AUDIO' | 'FILE' {
  if (asset.mimeType.startsWith('audio/')) {
    return 'AUDIO';
  }

  if (asset.mimeType.startsWith('image/')) {
    return 'IMAGE';
  }

  return 'FILE';
}

async function sendPayload(payload: SendMessagePayload, content: MessageContent) {
  const clientMessageId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const localMessage: LocalChatMessage = {
    id: `local-${clientMessageId}`,
    conversationId: conversationId.value,
    senderId: sessionStore.user?.id || '',
    senderNickname: sessionStore.user?.nickname || '我',
    type: payload.type || 'TEXT',
    status: 'SENT',
    content,
    sentAt: new Date().toISOString(),
    isMine: true,
    deliveryState: 'sending',
  };

  messages.value.push(localMessage);
  await scrollToBottom();

  try {
    const message = await conversationsApi.send(
      conversationId.value,
      {
        ...payload,
        clientMessageId,
      },
      sessionStore.accessToken,
    );
    replaceLocalMessage(localMessage.id, {
      ...message,
      deliveryState: 'sent',
    });
    await scrollToBottom();
  } catch (error) {
    replaceLocalMessage(localMessage.id, {
      ...localMessage,
      deliveryState: 'failed',
    });
    uni.showToast({
      title: error instanceof Error ? error.message : '发送失败',
      icon: 'none',
    });
  }
}

async function retryMessage(message: LocalChatMessage) {
  if (message.deliveryState !== 'failed') {
    return;
  }

  const payload: SendMessagePayload = {
    type: message.type,
    text: message.content.text,
    url: message.content.url,
    fileName: message.content.fileName,
    mimeType: message.content.mimeType,
    size: message.content.size,
    duration: message.content.duration,
  };

  replaceLocalMessage(message.id, {
    ...message,
    deliveryState: 'sending',
  });

  try {
    const sentMessage = await conversationsApi.send(
      conversationId.value,
      {
        ...payload,
        clientMessageId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      },
      sessionStore.accessToken,
    );
    replaceLocalMessage(message.id, {
      ...sentMessage,
      deliveryState: 'sent',
    });
  } catch (error) {
    replaceLocalMessage(message.id, {
      ...message,
      deliveryState: 'failed',
    });
    uni.showToast({
      title: error instanceof Error ? error.message : '发送失败',
      icon: 'none',
    });
  }
}

function openMessageActions(message: LocalChatMessage) {
  if (message.deliveryState === 'sending' || message.id.startsWith('local-')) {
    return;
  }

  const itemList =
    message.isMine && message.status === 'SENT' ? ['撤回消息', '仅自己删除'] : ['仅自己删除'];

  uni.showActionSheet({
    itemList,
    success: (result) => {
      const action = itemList[result.tapIndex];

      if (action === '撤回消息') {
        void revokeMessage(message);
      }

      if (action === '仅自己删除') {
        void deleteMessage(message);
      }
    },
  });
}

async function revokeMessage(message: LocalChatMessage) {
  try {
    const updated = await conversationsApi.revokeMessage(
      conversationId.value,
      message.id,
      sessionStore.accessToken,
    );
    updateExistingMessage(updated);
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '撤回失败',
      icon: 'none',
    });
  }
}

async function deleteMessage(message: LocalChatMessage) {
  try {
    await conversationsApi.deleteMessage(
      conversationId.value,
      message.id,
      sessionStore.accessToken,
    );
    messages.value = messages.value.filter((item) => item.id !== message.id);
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '删除失败',
      icon: 'none',
    });
  }
}

function replaceLocalMessage(localId: string, message: LocalChatMessage) {
  const index = messages.value.findIndex((item) => item.id === localId);

  if (index === -1) {
    return;
  }

  messages.value.splice(index, 1, message);
}

function messageText(message: LocalChatMessage) {
  if (message.status === 'REVOKED') {
    return '消息已撤回';
  }

  if (message.type === 'IMAGE') {
    return message.content.text || '[图片]';
  }

  if (message.type === 'AUDIO') {
    return message.content.fileName || '[语音]';
  }

  if (message.type === 'SYSTEM') {
    return message.content.text || '[系统消息]';
  }

  return message.content.text || message.content.fileName || '[文件]';
}

function deliveryStateLabel(state?: LocalChatMessage['deliveryState']) {
  if (state === 'sending') {
    return '发送中';
  }

  if (state === 'failed') {
    return '发送失败';
  }

  if (state === 'sent') {
    return '已发送';
  }

  return '';
}

function openGroupDetail() {
  uni.navigateTo({
    url: `/pages/group-detail/group-detail?conversationId=${conversationId.value}&title=${encodeURIComponent(
      conversationTitle.value,
    )}`,
  });
}

async function scrollToBottom() {
  scrollIntoView.value = '';
  await nextTick();
  scrollIntoView.value = 'message-bottom';
}
</script>

<template>
  <view class="page">
    <view v-if="conversationType === 'GROUP'" class="chat-toolbar">
      <text class="toolbar-title">群聊</text>
      <button class="toolbar-button" @tap="openGroupDetail">资料</button>
    </view>

    <scroll-view
      class="messages"
      scroll-y
      :scroll-into-view="scrollIntoView"
      @scrolltoupper="loadOlderMessages"
    >
      <view v-if="hasMore" class="load-more" @tap="loadOlderMessages">
        <text>{{ loadingOlder ? '加载中' : '加载更早消息' }}</text>
      </view>

      <view
        v-for="item in messages"
        :key="item.id"
        class="message-row"
        :class="{ mine: item.isMine, system: item.type === 'SYSTEM' }"
        @longpress="openMessageActions(item)"
      >
        <view>
          <view class="bubble" :class="{ revoked: item.status === 'REVOKED' }">
            <text v-if="!item.isMine && item.type !== 'SYSTEM'" class="sender">
              {{ item.senderNickname }}
            </text>
            <image
              v-if="item.type === 'IMAGE' && item.status !== 'REVOKED' && item.content.url"
              class="message-image"
              mode="widthFix"
              :src="item.content.url"
            />
            <text class="content">{{ messageText(item) }}</text>
          </view>
          <text
            v-if="item.isMine && item.deliveryState"
            class="state"
            :class="{ failed: item.deliveryState === 'failed' }"
            @tap="retryMessage(item)"
          >
            {{ deliveryStateLabel(item.deliveryState) }}
          </text>
        </view>
      </view>
      <view id="message-bottom" class="message-bottom" />
    </scroll-view>

    <view class="composer">
      <button class="tool-button" :disabled="sendingMedia" @tap="chooseImage">图</button>
      <button class="tool-button" :disabled="sendingMedia" @tap="chooseFile">件</button>
      <input
        v-model="draft"
        class="input"
        type="text"
        confirm-type="send"
        placeholder="输入消息"
        placeholder-class="placeholder"
        @confirm="sendMessage"
      />
      <button class="send" @tap="sendMessage">发送</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  background: #f6f7fb;
}

.messages {
  box-sizing: border-box;
  flex: 1;
  height: 0;
  padding: 24rpx;
}

.chat-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 20rpx;
  border-bottom: 1px solid #e5e8ef;
  background: #ffffff;
}

.toolbar-title {
  color: #687084;
  font-size: 24rpx;
}

.toolbar-button {
  width: 104rpx;
  height: 58rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #f4f7ff;
  color: #2377ff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 58rpx;
}

.toolbar-button::after {
  border: 0;
}

.load-more {
  padding: 12rpx 0 24rpx;
  color: #687084;
  font-size: 24rpx;
  text-align: center;
}

.message-row {
  display: flex;
  margin-bottom: 18rpx;
}

.message-row.mine {
  justify-content: flex-end;
}

.message-row.system {
  justify-content: center;
}

.bubble {
  max-width: 72vw;
  padding: 18rpx 20rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #ffffff;
}

.mine .bubble {
  border-color: #2377ff;
  background: #2377ff;
}

.system .bubble,
.bubble.revoked {
  border-color: transparent;
  background: #e9edf4;
}

.sender {
  display: block;
  margin-bottom: 8rpx;
  color: #687084;
  font-size: 22rpx;
}

.content {
  color: #151922;
  font-size: 28rpx;
  line-height: 1.45;
  word-break: break-word;
}

.mine .content {
  color: #ffffff;
}

.system .content,
.revoked .content {
  color: #687084;
}

.message-image {
  display: block;
  width: 360rpx;
  max-width: 62vw;
  margin-bottom: 10rpx;
  border-radius: 8rpx;
}

.state {
  display: block;
  margin-top: 6rpx;
  color: #8a92a6;
  font-size: 21rpx;
  text-align: right;
}

.state.failed {
  color: #e5484d;
}

.message-bottom {
  height: 1rpx;
}

.composer {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 16rpx 20rpx 22rpx;
  border-top: 1px solid #e5e8ef;
  background: #ffffff;
}

.tool-button {
  width: 64rpx;
  height: 64rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #f4f7ff;
  color: #2377ff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 64rpx;
}

.tool-button::after {
  border: 0;
}

.input {
  box-sizing: border-box;
  flex: 1;
  height: 74rpx;
  padding: 0 20rpx;
  border: 1px solid #e5e8ef;
  border-radius: 8rpx;
  background: #f9fafc;
  color: #151922;
  font-size: 27rpx;
}

.placeholder {
  color: #8a92a6;
}

.send {
  width: 104rpx;
  height: 74rpx;
  margin: 0;
  border-radius: 8rpx;
  background: #2377ff;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 74rpx;
}

.send::after {
  border: 0;
}
</style>
