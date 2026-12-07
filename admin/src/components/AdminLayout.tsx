import React, { useState } from 'react';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  FolderTree,
  Sliders,
  Users,
  Mail,
  MessageSquareQuote,
  Tag,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { api, clearAdminFallbackToken } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface AdminSession {
  id: string;
  email: string;
  name: string;
  role: 'admin';
}

const storefrontUrl =
  import.meta.env.VITE_STOREFRONT_URL || 'https://arshit-andhra-pickles.vercel.app/';

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['admin-me'],
    queryFn: async () => {
      const { data } = await api.get<{ admin: AdminSession }>('/admin/me');
      return data.admin;
    },
    retry: false,
  });

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen bg-cream-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-maroon-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-ink-600 font-medium">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  if (meQuery.isError || !meQuery.data) {
    clearAdminFallbackToken();
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    try {
      await api.post('/admin/logout');
    } catch {
      // ignore
    }
    clearAdminFallbackToken();
    queryClient.removeQueries({ queryKey: ['admin-me'] });
    showToast('Logged out successfully', 'info');
    navigate('/login', { replace: true });
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/orders', label: 'Orders', icon: ShoppingBag },
    { to: '/products', label: 'Products', icon: Package },
    { to: '/categories', label: 'Categories', icon: FolderTree },
    { to: '/customizations', label: 'Customizations', icon: Sliders },
    { to: '/customers', label: 'Customers', icon: Users },
    { to: '/messages', label: 'Enquiries', icon: Mail },
    { to: '/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
    { to: '/banners', label: 'Banners & Offers', icon: Tag },
    { to: '/settings', label: 'Store Settings', icon: Settings },
  ];

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-btn text-sm font-medium transition-colors ${
      isActive
        ? 'bg-maroon-700 text-cream-50 shadow-warm-sm'
        : 'text-ink-900 hover:bg-cream-100 hover:text-maroon-700'
    }`;

  return (
    <div className="min-h-screen bg-cream-50 flex text-ink-900">
      <aside
        className={`no-print hidden md:flex flex-col border-r border-gold-500/25 bg-cream-100/50 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-gold-500/20">
          {!collapsed && (
            <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
              <img
                src="/images/brand-logo.jpg"
                alt="Sri Arshith Andhra Pickles"
                className="h-9 w-auto object-contain rounded"
              />
              <span className="font-heading text-sm font-bold text-maroon-700 truncate">
                AAP Admin
              </span>
            </NavLink>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-btn text-ink-600 hover:bg-cream-100 hover:text-maroon-700 mx-auto"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <PanelLeftClose className="w-5 h-5" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navClass}
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gold-500/20 space-y-1">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-btn text-sm font-medium text-ink-600 hover:bg-cream-100 hover:text-maroon-700"
          >
            <ExternalLink className="w-5 h-5 shrink-0" />
            {!collapsed && <span>View Storefront</span>}
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-btn text-sm font-medium text-nonveg-600 hover:bg-nonveg-600/10"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 px-4 sm:px-6 bg-cream-50/90 backdrop-blur-sm border-b border-gold-500/20 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="md:hidden p-2 rounded-btn text-maroon-700 hover:bg-cream-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <img
              src="/images/brand-logo.jpg"
              alt="Sri Arshith Andhra Pickles"
              className="md:hidden h-8 w-auto object-contain rounded shrink-0"
            />
            <span className="font-heading text-base sm:text-lg font-bold text-maroon-700 truncate">
              Sri Arshith Andhra Pickles — Admin
            </span>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-ink-600">
              Signed in as <strong className="text-ink-900">{meQuery.data.name}</strong>
            </span>
            <a
              href={storefrontUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="md:hidden inline-flex items-center gap-1 text-xs font-semibold text-maroon-700"
            >
              Store <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-maroon-900/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-72 h-full bg-cream-50 p-4 flex flex-col shadow-warm-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gold-500/20">
              <span className="font-heading text-lg font-bold text-maroon-700">Admin Menu</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-btn text-ink-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={navClass}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-btn text-sm font-medium text-nonveg-600 hover:bg-nonveg-600/10"
            >
              <LogOut className="w-5 h-5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
