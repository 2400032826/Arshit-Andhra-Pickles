import React, { createContext, useCallback, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  api,
  clearCustomerFallbackToken,
  setCustomerFallbackToken,
} from '../lib/api';

export interface CustomerSession {
  id: string;
  email: string;
  name?: string;
  mobile?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface RequestOtpPayload {
  email: string;
  name?: string;
  mobile?: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
  name?: string;
  mobile?: string;
}

interface CustomerAuthContextValue {
  customer: CustomerSession | null;
  isLoading: boolean;
  requestOtp: (payload: RequestOtpPayload) => Promise<{ message: string; cooldownSeconds: number }>;
  verifyOtp: (payload: VerifyOtpPayload) => Promise<CustomerSession>;
  updateProfile: (payload: { name: string; mobile: string }) => Promise<CustomerSession>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | undefined>(undefined);

const fetchProfileOrNull = async (): Promise<CustomerSession | null> => {
  try {
    const { data } = await api.get<{ success: boolean; customer: CustomerSession }>(
      '/customer/profile'
    );
    return data.customer || null;
  } catch {
    return null;
  }
};

export const CustomerAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['customer-me'],
    queryFn: async () => {
      try {
        const { data } = await api.get<{
          authenticated: boolean;
          customer: CustomerSession | null;
        }>('/auth/session');

        if (!data.authenticated || !data.customer) {
          clearCustomerFallbackToken();
          return null;
        }

        // Hydrate full customer profile from /api/customer/profile on bootstrap/refresh
        const profile = await fetchProfileOrNull();
        const resolved = profile || data.customer;
        queryClient.setQueryData(['customer-profile', resolved.id], resolved);
        return resolved;
      } catch {
        return null;
      }
    },
    staleTime: 60 * 1000,
    refetchOnMount: true,
    retry: false,
  });

  const requestOtp = useCallback(async (payload: RequestOtpPayload) => {
    const { data } = await api.post<{ message: string; cooldownSeconds: number }>(
      '/auth/request-otp',
      payload
    );
    return data;
  }, []);

  const verifyOtp = useCallback(
    async (payload: VerifyOtpPayload) => {
      clearCustomerFallbackToken();
      const { data } = await api.post<{ customer: CustomerSession; token?: string }>(
        '/auth/verify-otp',
        payload
      );

      // Prefer httpOnly cookie; if blocked cross-site by browser, fall back to 24h Bearer token
      let loadedProfile = await fetchProfileOrNull();
      if (!loadedProfile && data.token) {
        setCustomerFallbackToken(data.token);
        loadedProfile = await fetchProfileOrNull();
      }

      const resolved = loadedProfile || data.customer;
      queryClient.setQueryData(['customer-me'], resolved);
      if (resolved?.id) {
        queryClient.setQueryData(['customer-profile', resolved.id], resolved);
      }
      return resolved;
    },
    [queryClient]
  );

  const updateProfile = useCallback(
    async (payload: { name: string; mobile: string }) => {
      const { data } = await api.patch<{ customer: CustomerSession }>(
        '/customer/profile',
        payload
      );
      queryClient.setQueryData(['customer-me'], data.customer);
      if (data.customer?.id) {
        queryClient.setQueryData(['customer-profile', data.customer.id], data.customer);
      }
      return data.customer;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error; still clear local session state
    }
    clearCustomerFallbackToken();
    queryClient.setQueryData(['customer-me'], null);
    queryClient.removeQueries({ queryKey: ['my-orders'] });
    queryClient.removeQueries({ queryKey: ['my-order-detail'] });
    queryClient.removeQueries({ queryKey: ['customer-profile'] });
  }, [queryClient]);

  const refreshSession = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['customer-me'] });
    await queryClient.invalidateQueries({ queryKey: ['customer-profile'] });
  }, [queryClient]);

  return (
    <CustomerAuthContext.Provider
      value={{
        customer: meQuery.data || null,
        isLoading: meQuery.isLoading,
        requestOtp,
        verifyOtp,
        updateProfile,
        logout,
        refreshSession,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
};

export const useCustomerAuth = (): CustomerAuthContextValue => {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used within CustomerAuthProvider');
  return ctx;
};
