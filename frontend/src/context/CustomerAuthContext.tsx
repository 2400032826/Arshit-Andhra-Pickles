import React, { createContext, useCallback, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export interface CustomerSession {
  id: string;
  email: string;
  name?: string;
  mobile?: string;
}

interface CustomerAuthContextValue {
  customer: CustomerSession | null;
  isLoading: boolean;
  requestOtp: (email: string) => Promise<{ message: string; cooldownSeconds: number }>;
  verifyOtp: (email: string, otp: string) => Promise<CustomerSession>;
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
    staleTime: 2 * 60 * 1000,
    retry: false,
  });

  const requestOtp = useCallback(async (email: string) => {
    const { data } = await api.post<{ message: string; cooldownSeconds: number }>(
      '/auth/request-otp',
      { email }
    );
    return data;
  }, []);

  const verifyOtp = useCallback(
    async (email: string, otp: string) => {
      const { data } = await api.post<{ customer: CustomerSession }>('/auth/verify-otp', {
        email,
        otp,
      });
      queryClient.setQueryData(['customer-me'], data.customer);
      return data.customer;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    queryClient.setQueryData(['customer-me'], null);
    queryClient.removeQueries({ queryKey: ['my-orders'] });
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
