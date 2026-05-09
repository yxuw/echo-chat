export const APP_NAME = 'EchoChat';

export const API_PREFIX = '/api';

export type ApiResponse<T> = {
  code: number;
  message: string;
  data: T;
};

export type HealthStatus = {
  name: typeof APP_NAME;
  status: 'ok';
  timestamp: string;
};
