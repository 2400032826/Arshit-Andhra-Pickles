import axios from 'axios';

const PRODUCTION_BACKEND_API_URL = 'https://arshit-pickles-api.onrender.com/api';

const isLocalhostHost = (): boolean => {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
};

const resolveApiBaseUrl = (raw?: string): string => {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  const effective =
    !trimmed || trimmed === '/api'
      ? isLocalhostHost()
        ? '/api'
        : PRODUCTION_BACKEND_API_URL
      : trimmed;

  if (/^https?:\/\//i.test(effective)) {
    const cleaned = effective.replace(/(\/api)+$/i, '');
    return `${cleaned}/api`;
  }
  return effective.startsWith('/') ? effective : `/${effective}`;
};

const CUSTOMER_FALLBACK_TOKEN_KEY = 'aap_customer_session_token';

export const getCustomerFallbackToken = (): string | null => {
  try {
    return typeof window !== 'undefined'
      ? window.localStorage.getItem(CUSTOMER_FALLBACK_TOKEN_KEY)
      : null;
  } catch {
    return null;
  }
};

export const setCustomerFallbackToken = (token: string): void => {
  try {
    if (typeof window !== 'undefined' && token) {
      window.localStorage.setItem(CUSTOMER_FALLBACK_TOKEN_KEY, token);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
};

export const clearCustomerFallbackToken = (): void => {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(CUSTOMER_FALLBACK_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
};

const baseURL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const fallbackToken = getCustomerFallbackToken();
  if (fallbackToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${fallbackToken}`;
  }
  return config;
});

export interface ApiFieldError {
  field: string;
  message: string;
}

export const getFieldErrors = (error: unknown): ApiFieldError[] => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      errors?: Array<{ field?: string; path?: string; message?: string }>;
    } | undefined;
    if (Array.isArray(data?.errors)) {
      return data.errors
        .filter((e) => e.message)
        .map((e) => ({
          field: e.field || e.path || 'root',
          message: e.message!,
        }));
    }
  }
  return [];
};

export const getErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      message?: string;
      errors?: Array<{ field?: string; path?: string; message?: string }>;
    } | undefined;
    if (data?.message) return data.message;
    if (data?.errors && data.errors.length > 0) {
      return data.errors.map((e) => e.message).filter(Boolean).join('. ');
    }
  }
  if (error instanceof Error) return error.message;
  return fallback;
};
