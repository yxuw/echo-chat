<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import type { ChatMessage } from '@echochat/shared';
import { conversationsApi } from '../../services/conversations';
import { RealtimeClient } from '../../services/realtime';
import { useSessionStore } from '../../stores/session';

type LocalChatMessage = ChatMessage & {
  deliveryState?: 'sending' | 'sent' | 'failed';
};

const sessionStore = useSessionStore();
const conversationId = ref('');
const messages = ref<LocalChatMessage[]>([]);
const draft = ref('');
const realtimeClient = new RealtimeClient();

onLoad((query) => {
  conversationId.value = String(query?.conversationId || '');
  const title = String(query?.title || '聊天');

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

  messages.value = (await conversationsApi.messages(
    conversationId.value,
    sessionStore.accessToken,
  )) as LocalChatMessage[];
  await nextTick();
}

function connectRealtime() {
  if (!sessionStore.accessToken) {
    return;
  }

  realtimeClient.connect({
    token: sessionStore.accessToken,
    onOpen: () => {
      acknowledgeCurrentConversation();
    },
    onMessage: (message) => {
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

      if (messages.value.some((item) => item.id === message.payload.id)) {
        return;
      }

      messages.value.push(message.payload);
      acknowledgeCurrentConversation();
    },
  });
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

  const clientMessageId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const localMessage: LocalChatMessage = {
    id: `local-${clientMessageId}`,
    conversationId: conversationId.value,
    senderId: sessionStore.user?.id || '',
    senderNickname: sessionStore.user?.nickname || '我',
    type: 'TEXT',
    content: {
      text,
    },
    sentAt: new Date().toISOString(),
    isMine: true,
    deliveryState: 'sending',
  };

  messages.value.push(localMessage);
  draft.value = '';

  try {
    const message = await conversationsApi.sendText(
      conversationId.value,
      {
        text,
        clientMessageId,
      },
      sessionStore.accessToken,
    );
    replaceLocalMessage(localMessage.id, {
      ...message,
      deliveryState: 'sent',
    });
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

function replaceLocalMessage(localId: string, message: LocalChatMessage) {
  const index = messages.value.findIndex((item) => item.id === localId);

  if (index === -1) {
    return;
  }

  messages.value.splice(index, 1, message);
}
</script>

<template>
  <view class="page">
    <scroll-view class="messages" scroll-y>
      <view
        v-for="item in messages"
        :key="item.id"
        class="message-row"
        :class="{ mine: item.isMine }"
      >
        <view>
          <view class="bubble">
            <text class="sender" v-if="!item.isMine">{{ item.senderNickname }}</text>
            <text class="content">{{ item.content.text }}</text>
          </view>
          <text v-if="item.isMine && item.deliveryState" class="state">
            {{ item.deliveryState === 'sending' ? '发送中' : item.deliveryState === 'failed' ? '发送失败' : '已发送' }}
          </text>
        </view>
      </view>
    </scroll-view>

    <view class="composer">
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
  height: calc(100vh - 112rpx);
  padding: 24rpx;
}

.message-row {
  display: flex;
  margin-bottom: 18rpx;
}

.message-row.mine {
  justify-content: flex-end;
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

.state {
  display: block;
  margin-top: 6rpx;
  color: #8a92a6;
  font-size: 21rpx;
  text-align: right;
}

.composer {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 16rpx 20rpx 22rpx;
  border-top: 1px solid #e5e8ef;
  background: #ffffff;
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
  width: 112rpx;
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
