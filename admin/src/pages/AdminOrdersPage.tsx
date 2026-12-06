import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Eye, Calendar } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord, OrderStatus } from '../types';
import { formatDateIST, formatINR } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';

const TABS = [
  'All',
  'New',
  'Pending',
  'Confirmed',
  'Preparing',
  'Dispatched',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export const getStatusBadgeClass = (status: OrderStatus) => {
  switch (status) {
    case 'Pending':
      return 'bg-gold-300/45 text-maroon-900 border-gold-500/40';
    case 'Confirmed':
      return 'bg-maroon-700/10 text-maroon-700 border-maroon-700/30';
    case 'Preparing':
    case 'Ready for Dispatch':
    case 'Shipped':
    case 'Out for Delivery':
      return 'bg-gold-500/25 text-maroon-900 border-gold-500/40';
    case 'Delivered':
      return 'bg-leaf-700/15 text-leaf-700 border-leaf-700/30';
    case 'Cancelled':
      return 'bg-nonveg-600/10 text-nonveg-600 border-nonveg-600/30';
    default:
      return 'bg-cream-100 text-ink-900 border-maroon-700/15';
  }
};

export const AdminOrdersPage: React.FC = () => {
  const [tab, setTab] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', tab, search, fromDate, toDate, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('tab', tab);
      if (search.trim()) params.set('search', search.trim());
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      params.set('page', String(page));
      params.set('limit', '20');
      const { data } = await api.get<{
        orders: OrderRecord[];
        pagination: { total: number; page: number; totalPages: number };
      }>(`/admin/orders?${params.toString()}`);
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
          Orders Management
        </h1>
        <p className="text-sm text-ink-600">
          Review orders, update preparation/dispatch status, message customers on WhatsApp, or print invoices.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-pill text-xs font-semibold border whitespace-nowrap transition-colors ${
              tab === t
                ? 'bg-maroon-700 text-cream-50 border-maroon-700'
                : 'bg-white text-ink-900 border-maroon-700/15 hover:bg-cream-100'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-card bg-white border border-maroon-700/10 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Order #, customer name, or mobile..."
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 pl-9 pr-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="w-4 h-4 text-ink-600 hidden sm:block" />
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
          />
          <span className="text-xs text-ink-600">to</span>
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
          />
        </div>
      </div>

      {ordersQuery.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : ordersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(ordersQuery.error, 'Could not load orders.')}
          onRetry={() => ordersQuery.refetch()}
        />
      ) : ordersQuery.data && ordersQuery.data.orders.length > 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 shadow-warm-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream-100/70 text-xs text-ink-600 uppercase">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {ordersQuery.data.orders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-cream-50/70">
                    <td className="py-3 px-4 font-bold text-maroon-700 whitespace-nowrap">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium block">{ord.customer.fullName}</span>
                      <span className="text-xs text-ink-600">
                        {ord.customer.mobile} {ord.customer.email ? `• ${ord.customer.email}` : ''}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-600">
                      {ord.items.length} item(s)
                      {ord.hasUnconfirmedItems && (
                        <span className="block text-[11px] font-semibold text-maroon-700">
                          + Custom Request
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold whitespace-nowrap">
                      {formatINR(ord.grandTotal)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-medium block">{ord.paymentMethod}</span>
                      <span className="text-ink-600">{ord.paymentStatus}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block rounded-pill border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${getStatusBadgeClass(
                          ord.status
                        )}`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-600 whitespace-nowrap">
                      {formatDateIST(ord.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link to={`/orders/${ord._id}`}>
                        <Button variant="secondary" size="sm">
                          <Eye className="w-3.5 h-3.5" /> View
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {ordersQuery.data.pagination.totalPages > 1 && (
            <div className="p-4 border-t border-maroon-700/10 flex items-center justify-between text-xs">
              <span>
                Page {page} of {ordersQuery.data.pagination.totalPages} (
                {ordersQuery.data.pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Prev
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= ordersQuery.data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-card bg-white border border-maroon-700/10 p-10 text-center text-sm text-ink-600">
          No orders match your current filter.
        </div>
      )}
    </div>
  );
};
