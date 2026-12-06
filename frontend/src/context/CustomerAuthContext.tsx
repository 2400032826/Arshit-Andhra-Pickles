import React, { createContext, useCallback, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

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
        return data.authenticated ? data.customer : null;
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
      const { data } = await api.post<{ customer: CustomerSession }>('/auth/verify-otp', payload);
      queryClient.setQueryData(['customer-me'], data.customer);
      return data.customer;
    },
    [queryClient]
  );

  const updateProfile = useCallback(
    async (payload: { name: string; mobile: string }) => {
      const { data } = await api.patch<{ customer: CustomerSession }>('/customer/profile', payload);
      queryClient.setQueryData(['customer-me'], data.customer);
      return data.customer;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error; still clear local session cache
    }
    queryClient.setQueryData(['customer-me'], null);
    queryClient.removeQueries({ queryKey: ['my-orders'] });
    queryClient.removeQueries({ queryKey: ['my-order-detail'] });
    queryClient.removeQueries({ queryKey: ['customer-profile'] });
  }, [queryClient]);

  const refreshSession = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['customer-me'] });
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
