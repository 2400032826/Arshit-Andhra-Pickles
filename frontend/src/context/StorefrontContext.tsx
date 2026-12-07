import React, { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Category, StoreSettingsPublic } from '../types';

interface StorefrontContextValue {
  settings: StoreSettingsPublic;
  categories: Category[];
  isLoading: boolean;
}

const DEFAULT_SETTINGS: StoreSettingsPublic = {
  storeName: 'Sri Arshith Andhra Pickles',
  tagline: 'Traditional Taste... Forever',
  logoUrl: '/images/brand-logo.png',
  whatsappNumber: '8884479045',
  contactPhone: '',
  email: '',
  address: '',
  latitude: 16.398106,
  longitude: 77.362017,
  businessHours: {
    enabled: true,
    daysLabel: 'Mon – Sun',
    openTime: '09:00',
    closeTime: '21:00',
    closedDays: [],
  },
  socialLinks: {},
  deliveryCharge: 60,
  freeDeliveryThreshold: 999,
  minimumOrderAmount: 0,
  paymentConfig: {
    codEnabled: true,
    upiEnabled: false,
    upiId: '',
    upiDisplayName: 'Sri Arshith Andhra Pickles',
    upiInstructions: '',
  },
  customPickleRequestEnabled: true,
  customPickleDefaultPrice: null,
  heroTitle: 'Traditional Taste... Forever',
  heroSubtitle: 'Authentic homemade-style Andhra pickles crafted with traditional recipes.',
  heroImageUrl: '',
  trustClaims: [],
  whyChooseUs: [],
  banners: [],
  testimonials: [],
  aboutStory: {
    headline: 'Our Story',
    body: '',
    highlights: [],
    imageUrl: '',
  },
  termsAndConditions: '',
  privacyPolicy: '',
};

const StorefrontContext = createContext<StorefrontContextValue | undefined>(undefined);

export const StorefrontProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const settingsQuery = useQuery({
    queryKey: ['storefront-settings'],
    queryFn: async () => {
      const { data } = await api.get<StoreSettingsPublic>('/storefront/settings');
      const normalizedStoreName =
        !data.storeName || /^arshit\s+andhra\s+pickles$/i.test(data.storeName.trim())
          ? 'Sri Arshith Andhra Pickles'
          : data.storeName;
      return {
        ...data,
        storeName: normalizedStoreName,
      };
    },
    staleTime: 60 * 1000,
  });

  const categoriesQuery = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => {
      const { data } = await api.get<{ categories: Category[] }>('/categories');
      return data.categories;
    },
    staleTime: 60 * 1000,
  });

  return (
    <StorefrontContext.Provider
      value={{
        settings: settingsQuery.data || DEFAULT_SETTINGS,
        categories: categoriesQuery.data || [],
        isLoading: settingsQuery.isLoading || categoriesQuery.isLoading,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  );
};

export const useStorefront = (): StorefrontContextValue => {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error('useStorefront must be used within StorefrontProvider');
  return ctx;
};
