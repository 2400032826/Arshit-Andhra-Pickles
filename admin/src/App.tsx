import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './components/AdminLayout';

const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminOrdersPage = lazy(() =>
  import('./pages/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminOrderDetailPage = lazy(() =>
  import('./pages/AdminOrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage }))
);
const AdminProductsPage = lazy(() =>
  import('./pages/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminProductFormPage = lazy(() =>
  import('./pages/AdminProductFormPage').then((m) => ({ default: m.AdminProductFormPage }))
);
const AdminCategoriesPage = lazy(() =>
  import('./pages/AdminCategoriesPage').then((m) => ({ default: m.AdminCategoriesPage }))
);
const AdminCustomizationsPage = lazy(() =>
  import('./pages/AdminCustomizationsPage').then((m) => ({
    default: m.AdminCustomizationsPage,
  }))
);
const AdminCustomersPage = lazy(() =>
  import('./pages/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminMessagesPage = lazy(() =>
  import('./pages/AdminMessagesPage').then((m) => ({ default: m.AdminMessagesPage }))
);
const AdminTestimonialsPage = lazy(() =>
  import('./pages/AdminTestimonialsPage').then((m) => ({
    default: m.AdminTestimonialsPage,
  }))
);
const AdminBannersPage = lazy(() =>
  import('./pages/AdminBannersPage').then((m) => ({ default: m.AdminBannersPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const PageFallback: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-9 h-9 border-4 border-maroon-700 border-t-transparent rounded-full animate-spin" />
  </div>
);

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<AdminLoginPage />} />
            <Route path="/" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="orders/:id" element={<AdminOrderDetailPage />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="products/new" element={<AdminProductFormPage />} />
              <Route path="products/:id/edit" element={<AdminProductFormPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="customizations" element={<AdminCustomizationsPage />} />
              <Route path="customers" element={<AdminCustomersPage />} />
              <Route path="messages" element={<AdminMessagesPage />} />
              <Route path="testimonials" element={<AdminTestimonialsPage />} />
              <Route path="banners" element={<AdminBannersPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  </QueryClientProvider>
);

export default App;
