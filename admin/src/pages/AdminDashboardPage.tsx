import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  Package,
  IndianRupee,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { formatDateIST, formatINR } from '../lib/utils';
import { ErrorState } from '../components/ui/ErrorState';

interface DashboardResponse {
  kpis: {
    totalOrders: number;
    todaysOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    totalProducts: number;
    activeProducts: number;
    totalSales: number;
  };
  chartData: Array<{ date: string; orders: number; revenue: number }>;
  recentOrders: OrderRecord[];
}

export const AdminDashboardPage: React.FC = () => {
  const [days, setDays] = useState<7 | 30 | 90>(30);

  const dashQuery = useQuery({
    queryKey: ['admin-dashboard', days],
    queryFn: async () => {
      const { data } = await api.get<DashboardResponse>(`/admin/dashboard?days=${days}`);
      return data;
    },
  });

  if (dashQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-28 rounded-card skeleton-shimmer" />
          ))}
        </div>
        <div className="h-80 rounded-card skeleton-shimmer" />
      </div>
    );
  }

  if (dashQuery.isError || !dashQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(dashQuery.error, 'Could not load dashboard metrics.')}
        onRetry={() => dashQuery.refetch()}
      />
    );
  }

  const { kpis, chartData, recentOrders } = dashQuery.data;
  const hasAnyOrders = kpis.totalOrders > 0;

  const cards = [
    { label: 'Total Orders', value: kpis.totalOrders, icon: ShoppingBag, accent: 'text-maroon-700' },
    { label: "Today's Orders", value: kpis.todaysOrders, icon: TrendingUp, accent: 'text-maroon-700' },
    { label: 'Pending Orders', value: kpis.pendingOrders, icon: Clock, accent: 'text-gold-500' },
    { label: 'Confirmed Orders', value: kpis.confirmedOrders, icon: CheckCircle2, accent: 'text-leaf-700' },
    { label: 'Total Products', value: kpis.totalProducts, icon: Package, accent: 'text-ink-900' },
    { label: 'Active Products', value: kpis.activeProducts, icon: Package, accent: 'text-leaf-700' },
    {
      label: 'Total Sales (Excl. Cancelled)',
      value: formatINR(kpis.totalSales),
      icon: IndianRupee,
      accent: 'text-maroon-700',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Dashboard Overview
          </h1>
          <p className="text-sm text-ink-600">
            Live metrics calculated directly from MongoDB orders and catalog.
          </p>
        </div>

        <div className="inline-flex rounded-btn border border-maroon-700/20 bg-cream-100/60 p-1">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                days === d
                  ? 'bg-maroon-700 text-cream-50'
                  : 'text-ink-600 hover:text-maroon-700'
              }`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm flex items-start justify-between"
            >
              <div>
                <span className="text-xs font-medium text-ink-600">{c.label}</span>
                <p className={`text-2xl font-bold mt-1.5 ${c.accent}`}>{c.value}</p>
              </div>
              <div className="p-2.5 rounded-btn bg-cream-100 text-maroon-700">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {!hasAnyOrders ? (
        <div className="rounded-card bg-white border border-maroon-700/10 p-10 text-center space-y-2 shadow-warm-sm">
          <h2 className="font-heading text-xl font-bold text-maroon-700">
            No Order Analytics Yet
          </h2>
          <p className="text-sm text-ink-600 max-w-md mx-auto">
            Revenue and order charts will populate automatically once customers begin placing real orders.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm">
            <h2 className="font-heading text-lg font-bold text-maroon-700 mb-4">
              Revenue Over Last {days} Days (₹)
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6CF8F" opacity={0.4} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => [`₹${val}`, 'Revenue']} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#6B1220"
                    fill="#C9A24B"
                    fillOpacity={0.28}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm">
            <h2 className="font-heading text-lg font-bold text-maroon-700 mb-4">
              Orders Over Last {days} Days
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6CF8F" opacity={0.4} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#6B1220" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-bold text-maroon-700">Recent Orders</h2>
          <Link
            to="/orders"
            className="text-xs font-semibold text-maroon-700 inline-flex items-center gap-1 hover:underline"
          >
            View All Orders <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="text-sm text-ink-600 py-6 text-center">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-maroon-700/10 text-xs text-ink-600 uppercase">
                  <th className="py-2.5 pr-4">Order #</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Total</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {recentOrders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-cream-50/70">
                    <td className="py-3 pr-4 font-semibold text-maroon-700">
                      <Link to={`/orders/${ord._id}`} className="hover:underline">
                        {ord.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="font-medium block">{ord.customer.fullName}</span>
                      <span className="text-xs text-ink-600">{ord.customer.mobile}</span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-ink-600">
                      {formatDateIST(ord.createdAt)}
                    </td>
                    <td className="py-3 pr-4 font-semibold">{formatINR(ord.grandTotal)}</td>
                    <td className="py-3">
                      <span className="inline-block rounded-pill bg-cream-100 text-maroon-700 px-2.5 py-0.5 text-xs font-semibold">
                        {ord.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
