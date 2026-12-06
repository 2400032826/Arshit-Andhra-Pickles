import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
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
