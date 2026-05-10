import type { RealtimeClientMessage, RealtimeServerMessage } from '@echochat/shared';

type RealtimeOptions = {
  token: string;
  onMessage?: (message: RealtimeServerMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
};

export class RealtimeClient {
  private socketTask?: UniApp.SocketTask;
  private readonly url: string;
  private options?: RealtimeOptions;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private reconnectAttempts = 0;
  private manuallyClosed = false;

  constructor(url = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws') {
    this.url = url;
  }

  connect(options: RealtimeOptions) {
    this.options = options;
    this.manuallyClosed = false;
    const separator = this.url.includes('?') ? '&' : '?';

    this.socketTask = uni.connectSocket({
      url: `${this.url}${separator}token=${encodeURIComponent(options.token)}`,
      complete: () => undefined,
    });

    this.socketTask.onOpen(() => {
      this.reconnectAttempts = 0;
      options.onOpen?.();
    });
    this.socketTask.onClose(() => {
      options.onClose?.();
      this.scheduleReconnect();
    });
    this.socketTask.onMessage((event) => {
      const data =
        typeof event.data === 'string'
          ? (JSON.parse(event.data) as RealtimeServerMessage)
          : event.data;
      options.onMessage?.(data as RealtimeServerMessage);
    });
  }

  close() {
    this.manuallyClosed = true;
    this.clearReconnectTimer();
    this.socketTask?.close({});
    this.socketTask = undefined;
  }

  send(message: RealtimeClientMessage) {
    this.socketTask?.send({
      data: JSON.stringify(message),
    });
  }

  private scheduleReconnect() {
    if (this.manuallyClosed || !this.options) {
      return;
    }

    this.clearReconnectTimer();
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 10000);
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      if (this.options) {
        this.connect(this.options);
      }
    }, delay);
  }

  private clearReconnectTimer() {
    if (!this.reconnectTimer) {
      return;
    }

    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
  }
}
