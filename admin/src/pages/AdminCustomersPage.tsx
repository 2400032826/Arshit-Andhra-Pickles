import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Users, ChevronDown, ChevronUp } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { CustomerRecord } from '../types';
import { formatDateIST, formatINR } from '../lib/utils';
import { ErrorState } from '../components/ui/ErrorState';

export const AdminCustomersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const custQuery = useQuery({
    queryKey: ['admin-customers', search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      const { data } = await api.get<{ customers: CustomerRecord[] }>(
        `/admin/customers?${params.toString()}`
      );
      return data.customers;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
          Verified Customers
        </h1>
        <p className="text-sm text-ink-600">
          Customers who verified their email via OTP, along with their order counts and purchase history.
        </p>
      </div>

      <div className="rounded-card bg-white border border-maroon-700/10 p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-ink-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email, name, or mobile..."
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 pl-9 pr-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
          />
        </div>
      </div>

      {custQuery.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : custQuery.isError ? (
        <ErrorState
          message={getErrorMessage(custQuery.error)}
          onRetry={() => custQuery.refetch()}
        />
      ) : !custQuery.data || custQuery.data.length === 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 p-12 text-center space-y-2">
          <Users className="w-8 h-8 text-maroon-700/40 mx-auto" />
          <p className="text-sm text-ink-600">No verified customers found yet.</p>
        </div>
      ) : (
        <div className="rounded-card bg-white border border-maroon-700/10 shadow-warm-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream-100/70 text-xs text-ink-600 uppercase">
                <tr>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Name &amp; Mobile</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Total Spent</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {custQuery.data.map((cust) => {
                  const isOpen = expandedId === cust._id;
                  return (
                    <React.Fragment key={cust._id}>
                      <tr className="hover:bg-cream-50/70">
                        <td className="py-3 px-4 font-semibold text-maroon-700">
                          {cust.email}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium block">{cust.name || '—'}</span>
                          <span className="text-xs text-ink-600">{cust.mobile || ''}</span>
                        </td>
                        <td className="py-3 px-4 font-semibold">{cust.orderCount}</td>
                        <td className="py-3 px-4 font-semibold">{formatINR(cust.totalSpent)}</td>
                        <td className="py-3 px-4 text-xs text-ink-600">
                          {cust.lastLoginAt ? formatDateIST(cust.lastLoginAt) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {cust.orders.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : cust._id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-700 hover:underline"
                            >
                              {isOpen ? (
                                <>
                                  Hide <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  View Orders <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-cream-50">
                          <td colSpan={6} className="px-6 py-3">
                            <div className="flex flex-wrap gap-2">
                              {cust.orders.map((ord) => (
                                <Link
                                  key={ord._id}
                                  to={`/orders/${ord._id}`}
                                  className="inline-flex items-center gap-2 rounded-btn bg-white border border-maroon-700/15 px-3 py-1.5 text-xs hover:border-maroon-700"
                                >
                                  <strong className="text-maroon-700">{ord.orderNumber}</strong>
                                  <span>{formatINR(ord.grandTotal)}</span>
                                  <span className="rounded-pill bg-cream-100 px-2 py-0.5 font-medium">
                                    {ord.status}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
