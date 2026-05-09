type RealtimeMessage = {
  event: string;
  payload?: unknown;
};

type RealtimeOptions = {
  token?: string;
  onMessage?: (message: RealtimeMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
};

export class RealtimeClient {
  private socketTask?: UniApp.SocketTask;
  private readonly url: string;

  constructor(url = import.meta.env.VITE_WS_URL || 'ws://localhost:3000') {
    this.url = url;
  }

  connect(options: RealtimeOptions = {}) {
    this.socketTask = uni.connectSocket({
      url: this.url,
      header: options.token ? { Authorization: `Bearer ${options.token}` } : {},
      complete: () => undefined,
    });

    this.socketTask.onOpen(() => options.onOpen?.());
    this.socketTask.onClose(() => options.onClose?.());
    this.socketTask.onMessage((event) => {
      const data =
        typeof event.data === 'string' ? (JSON.parse(event.data) as RealtimeMessage) : event.data;
      options.onMessage?.(data as RealtimeMessage);
    });
  }

  send(message: RealtimeMessage) {
    this.socketTask?.send({
      data: JSON.stringify(message),
    });
  }

  close() {
    this.socketTask?.close({});
    this.socketTask = undefined;
  }
}
