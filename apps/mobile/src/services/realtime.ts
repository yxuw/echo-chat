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

  constructor(url = import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws') {
    this.url = url;
  }

  connect(options: RealtimeOptions) {
    const separator = this.url.includes('?') ? '&' : '?';

    this.socketTask = uni.connectSocket({
      url: `${this.url}${separator}token=${encodeURIComponent(options.token)}`,
      complete: () => undefined,
    });

    this.socketTask.onOpen(() => options.onOpen?.());
    this.socketTask.onClose(() => options.onClose?.());
    this.socketTask.onMessage((event) => {
      const data =
        typeof event.data === 'string' ? (JSON.parse(event.data) as RealtimeServerMessage) : event.data;
      options.onMessage?.(data as RealtimeServerMessage);
    });
  }

  close() {
    this.socketTask?.close({});
    this.socketTask = undefined;
  }

  send(message: RealtimeClientMessage) {
    this.socketTask?.send({
      data: JSON.stringify(message),
    });
  }
}
