import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package, MessageCircle, ChevronDown, ChevronUp, LogOut } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { OrderStatusStepper } from '../components/ui/OrderStatusStepper';
import { OtpLoginCard } from '../components/auth/OtpLoginCard';
import { formatDateIST, formatINR } from '../lib/utils';

type CustomerOrder = OrderRecord & { whatsappUrl: string };

export const MyOrdersPage: React.FC = () => {
  const { customer, isLoading: authLoading, logout } = useCustomerAuth();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['my-orders', customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      const { data } = await api.get<{ orders: CustomerOrder[] }>('/orders/my');
      return data.orders;
    },
  });

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'My Orders' }]} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
            My Orders
          </h1>
          <p className="text-sm text-ink-600 mt-1">
            {customer
              ? `Showing orders placed with ${customer.email}`
              : 'Verify your email with a 6-digit OTP to view your order history.'}
          </p>
        </div>

        {customer && (
          <Button variant="ghost" size="sm" onClick={() => void logout()}>
            <LogOut className="w-4 h-4" />
            Sign Out ({customer.email})
          </Button>
        )}
      </div>

      {authLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer max-w-lg mx-auto" />
      ) : !customer ? (
        <div className="max-w-lg mx-auto">
          <OtpLoginCard
            title="View Your Orders"
            subtitle="Sign in with your email and a 6-digit verification code. No password required."
          />
          <p className="text-xs text-ink-600 text-center mt-4">
            Looking for a specific order using order number + mobile?{' '}
            <Link to="/track-order" className="text-maroon-700 font-semibold hover:underline">
              Use Guest Order Tracking
            </Link>
          </p>
        </div>
      ) : ordersQuery.isLoading ? (
        <div className="space-y-4">
          <div className="h-36 rounded-card skeleton-shimmer" />
          <div className="h-36 rounded-card skeleton-shimmer" />
        </div>
      ) : ordersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(ordersQuery.error, 'Could not load your orders.')}
          onRetry={() => ordersQuery.refetch()}
        />
      ) : !ordersQuery.data || ordersQuery.data.length === 0 ? (
        <EmptyState
          icon={<Package className="w-7 h-7" />}
          title="No orders yet"
          description="You haven't placed any pickle orders under this email address yet."
          action={
            <Link to="/shop">
              <Button variant="primary">Browse Pickles</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {ordersQuery.data.map((order) => {
            const isOpen = expandedId === order._id;
            return (
              <div
                key={order._id}
                className="rounded-card bg-cream-100/60 border border-gold-500/25 shadow-warm-sm overflow-hidden"
              >
                <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-heading text-xl font-bold text-maroon-700">
                        {order.orderNumber}
                      </span>
                      <span className="rounded-pill bg-maroon-700 text-cream-50 px-3 py-0.5 text-xs font-bold">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-ink-600">
                      Placed on {formatDateIST(order.createdAt)} • {order.items.length} item(s) •{' '}
                      <strong>{formatINR(order.grandTotal)}</strong> ({order.paymentMethod})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {order.whatsappUrl && (
                      <a
                        href={order.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button
                          variant="primary"
                          size="sm"
                          className="bg-veg-600 hover:bg-leaf-700"
                        >
                          <MessageCircle className="w-4 h-4" />
                          Send on WhatsApp
                        </Button>
                      </a>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setExpandedId(isOpen ? null : order._id)}
                    >
                      {isOpen ? (
                        <>
                          Hide Details <ChevronUp className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          Track &amp; Details <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-maroon-700/15 bg-cream-50 p-5 sm:p-6 space-y-5">
                    <OrderStatusStepper
                      currentStatus={order.status}
                      history={order.statusHistory}
                    />

                    <div className="divide-y divide-maroon-700/10 rounded-btn bg-cream-100/50 border border-maroon-700/10 px-4">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="py-3 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <FoodTypeBadge foodType={item.foodType} compact />
                            <div>
                              <span className="font-semibold text-ink-900">
                                {item.productName}
                              </span>
                              <span className="block text-xs text-ink-600">
                                {item.packSizeLabel} × {item.quantity}
                              </span>
                            </div>
                          </div>
                          <span className="font-semibold text-maroon-700">
                            {item.priceRequiresConfirmation
                              ? 'Requires confirmation'
                              : formatINR(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
