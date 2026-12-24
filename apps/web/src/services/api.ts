import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';

let accessToken: string | null = null;
let onLogoutCallback: (() => void) | null = null;
let refreshPromise: Promise<string> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setLogoutHandler(cb: (() => void) | null): void {
  onLogoutCallback = cb;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken && config.headers) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

async function refreshAccessTokenSingleFlight(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<{ accessToken: string }>(
        '/auth/refresh',
        {},
        { _skipAuthRefresh: true } as unknown as InternalAxiosRequestConfig
      )
      .then((res) => {
        const newToken = res.data.accessToken;
        setAccessToken(newToken);
        return newToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean; _skipAuthRefresh?: boolean }) | undefined;

    if (
      !original ||
      error.response?.status !== 401 ||
      original._retry ||
      original._skipAuthRefresh ||
      original.url?.includes('/auth/login') ||
      original.url?.includes('/auth/register') ||
      original.url?.includes('/auth/refresh')
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      const newToken = await refreshAccessTokenSingleFlight();
      if (original.headers) {
        original.headers.Authorization = `Bearer ${newToken}`;
      }
      return api(original);
    } catch (refreshError) {
      setAccessToken(null);
      onLogoutCallback?.();
      return Promise.reject(refreshError);
    }
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const msg = (err.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
    if (status === 429) {
      return msg ?? 'Too many requests. Please wait a moment and try again.';
    }
    if (status === 409) {
      return msg ?? 'This action conflicts with the current state.';
    }
    return msg ?? fallback;
  }
  return fallback;
}
