import type { ApiResponse } from '@echochat/shared';

const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  token?: string;
};

export function request<T>(url: string, options: RequestOptions = {}) {
  const { method = 'GET', data, token } = options;

  return new Promise<T>((resolve, reject) => {
    uni.request({
      url: `${baseUrl}${url}`,
      method,
      data,
      header: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          const body = response.data as ApiResponse<T> | T;
          resolve((body as ApiResponse<T>).data ?? (body as T));
          return;
        }

        reject(new Error(`Request failed with status ${response.statusCode}`));
      },
      fail: reject,
    });
  });
}

export const http = {
  get: <T>(url: string, token?: string) => request<T>(url, { method: 'GET', token }),
  post: <T>(url: string, data?: unknown, token?: string) =>
    request<T>(url, { method: 'POST', data, token }),
};
