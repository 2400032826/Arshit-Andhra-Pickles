import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  LogOut,
  PackageSearch,
  Calendar,
  MapPin,
  CreditCard,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { OrderStatusStepper, getOrderStatusBadgeClass } from '../components/ui/OrderStatusStepper';
import { OrderItemRow } from '../components/ui/OrderItemRow';
import { OtpLoginCard } from '../components/auth/OtpLoginCard';
import { formatDateIST, formatDateOnlyIST, formatINR, optimizeImageUrl } from '../lib/utils';

type CustomerOrder = OrderRecord & { whatsappUrl: string };

type OrderFilter =
  | 'All Orders'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

const ORDER_FILTERS: OrderFilter[] = [
  'All Orders',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const matchesFilter = (order: CustomerOrder, filter: OrderFilter): boolean => {
  if (filter === 'All Orders') return true;
  if (filter === 'Processing') {
    return ['Pending', 'Confirmed', 'Preparing', 'Ready for Dispatch'].includes(order.status);
  }
  return order.status === filter;
};

export const MyOrdersPage: React.FC = () => {
  const { customer, isLoading: authLoading, logout } = useCustomerAuth();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('All Orders');

  const ordersQuery = useQuery({
    queryKey: ['my-orders', customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      const { data } = await api.get<{ orders: CustomerOrder[] }>('/orders/my');
      return data.orders;
    },
  });

  const orders = ordersQuery.data || [];

  const filterCounts = useMemo(() => {
    const counts: Record<OrderFilter, number> = {
      'All Orders': orders.length,
      Processing: 0,
      Shipped: 0,
      'Out for Delivery': 0,
      Delivered: 0,
      Cancelled: 0,
    };
    for (const ord of orders) {
      if (['Pending', 'Confirmed', 'Preparing', 'Ready for Dispatch'].includes(ord.status)) {
        counts.Processing += 1;
      } else if (ord.status === 'Shipped') counts.Shipped += 1;
      else if (ord.status === 'Out for Delivery') counts['Out for Delivery'] += 1;
      else if (ord.status === 'Delivered') counts.Delivered += 1;
      else if (ord.status === 'Cancelled') counts.Cancelled += 1;
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(
    () => orders.filter((ord) => matchesFilter(ord, activeFilter)),
    [orders, activeFilter]
  );

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12 pb-24 md:pb-14">
      <Breadcrumbs items={[{ label: 'My Orders' }]} />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="space-y-2 min-w-0">
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
            My Orders
          </h1>
          <p className="text-sm sm:text-base text-ink-600 break-words">
            {customer
              ? `Order history & live status for ${customer.name ? `${customer.name} (${customer.email})` : customer.email}`
              : 'Sign in with your name, mobile number, and 6-digit email OTP to view your orders.'}
          </p>
          <OrnamentalDivider className="!justify-start" />
        </div>

        {customer && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/account">
              <Button variant="secondary" size="sm">
                My Profile
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => void logout()}>
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        )}
      </div>

      {authLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer max-w-lg mx-auto" />
      ) : !customer ? (
        <div className="max-w-lg mx-auto">
          <OtpLoginCard
            title="Sign In to View Your Orders"
            subtitle="Enter your full name, 10-digit mobile number, and email address for a 6-digit verification code."
          />
          <p className="text-xs text-ink-600 text-center mt-4">
            Want to track a single order without logging in?{' '}
            <Link to="/track-order" className="text-maroon-700 font-semibold hover:underline">
              Use Public Order Tracking
            </Link>
          </p>
        </div>
      ) : ordersQuery.isLoading ? (
        <div className="space-y-4">
          <div className="h-40 rounded-card skeleton-shimmer" />
          <div className="h-40 rounded-card skeleton-shimmer" />
        </div>
      ) : ordersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(ordersQuery.error, 'Could not load your orders.')}
          onRetry={() => ordersQuery.refetch()}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package className="w-7 h-7" />}
          title="No orders placed yet"
          description="You haven't placed any homemade Andhra pickle orders under this account yet."
          action={
            <Link to="/shop">
              <Button variant="primary" size="lg">
                Shop Pickles
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Status Filters */}
          <div
            className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1"
            role="tablist"
            aria-label="Filter orders by status"
          >
            {ORDER_FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(filter)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-pill text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? 'bg-maroon-700 text-cream-50 border-maroon-700 shadow-warm-sm'
                      : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:bg-cream-100'
                  }`}
                >
                  {filter}{' '}
                  <span className={`ml-1 text-[11px] ${active ? 'text-gold-300' : 'text-ink-600'}`}>
                    ({filterCounts[filter]})
                  </span>
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={<Package className="w-7 h-7" />}
              title={`No "${activeFilter}" orders`}
              description="None of your orders currently match this status filter."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={() => setActiveFilter('All Orders')}>
                    Show All Orders
                  </Button>
                  <Link to="/shop">
                    <Button variant="primary">Shop Pickles</Button>
                  </Link>
                </div>
              }
            />
          ) : (
            <div className="space-y-5">
              {filteredOrders.map((order) => {
                const isOpen = expandedId === order._id;
                const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

                return (
                  <article
                    key={order._id}
                    className="rounded-card bg-cream-100/60 border border-gold-500/30 shadow-warm-sm overflow-hidden"
                  >
                    <div className="p-4 sm:p-6 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-heading text-lg sm:text-xl font-bold text-maroon-700 break-all">
                              {order.orderNumber}
                            </h2>
                            <span
                              className={`rounded-pill px-3 py-0.5 text-xs font-bold ${getOrderStatusBadgeClass(
                                order.status
                              )}`}
                            >
                              {order.status}
                            </span>
                          </div>
                          <p className="text-xs text-ink-600">
                            Ordered on {formatDateIST(order.createdAt)} • {totalUnits} jar
                            {totalUnits === 1 ? '' : 's'}
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-left md:text-right">
                          <div>
                            <p className="text-base sm:text-lg font-bold text-maroon-700">
                              {formatINR(order.grandTotal)}
                            </p>
                            <p className="text-xs text-ink-600 flex items-center md:justify-end gap-1">
                              <CreditCard className="w-3.5 h-3.5 text-maroon-700 shrink-0" />
                              {order.paymentMethod} •{' '}
                              <span className="font-semibold text-ink-900">
                                {order.paymentStatus}
                              </span>
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Product Thumbnails & Summary Strip */}
                      <div className="rounded-btn bg-cream-50/90 border border-maroon-700/10 p-3 sm:p-4 space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          {order.items.slice(0, 3).map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2.5 min-w-0 max-w-full sm:max-w-[260px]"
                            >
                              {item.imageUrl ? (
                                <img
                                  src={optimizeImageUrl(item.imageUrl, 120)}
                                  alt={item.productName}
                                  loading="lazy"
                                  className="w-11 h-11 rounded-btn object-cover border border-gold-500/25 shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-btn bg-cream-100 border border-maroon-700/15 flex items-center justify-center text-maroon-700 shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-semibold text-ink-900 truncate">
                                  {item.productName}
                                </p>
                                <p className="text-[11px] text-ink-600">
                                  {item.packSizeLabel} × {item.quantity}
                                </p>
                              </div>
                            </div>
                          ))}
                          {order.items.length > 3 && (
                            <span className="text-xs font-semibold text-maroon-700 px-2.5 py-1 rounded-pill bg-cream-100">
                              +{order.items.length - 3} more item
                              {order.items.length - 3 === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-maroon-700/10 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-ink-700">
                            <Calendar className="w-3.5 h-3.5 text-maroon-700 shrink-0" />
                            <span>
                              Expected Delivery:{' '}
                              <strong className="text-ink-900">
                                {order.expectedDeliveryDate
                                  ? formatDateOnlyIST(order.expectedDeliveryDate)
                                  : 'To be confirmed by store'}
                              </strong>
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-ink-600 truncate">
                            <MapPin className="w-3.5 h-3.5 text-maroon-700 shrink-0" />
                            {order.customer.villageOrCity}, {order.customer.state} -{' '}
                            {order.customer.pinCode}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons (Mobile stacked full-width, Desktop inline) */}
                      <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 pt-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setExpandedId(isOpen ? null : order._id)}
                          className="w-full sm:w-auto"
                        >
                          {isOpen ? (
                            <>
                              Hide Order Details <ChevronUp className="w-4 h-4" />
                            </>
                          ) : (
                            <>
                              View Order Details <ChevronDown className="w-4 h-4" />
                            </>
                          )}
                        </Button>

                        <Link
                          to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                          className="w-full sm:w-auto"
                        >
                          <Button variant="gold" size="sm" className="w-full sm:w-auto">
                            <PackageSearch className="w-4 h-4" />
                            Track Order
                          </Button>
                        </Link>

                        {order.whatsappUrl && (
                          <a
                            href={order.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full sm:w-auto sm:ml-auto"
                          >
                            <Button
                              variant="primary"
                              size="sm"
                              className="w-full sm:w-auto bg-veg-600 hover:bg-leaf-700"
                            >
                              <MessageCircle className="w-4 h-4" />
                              Send on WhatsApp
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-maroon-700/15 bg-cream-50 p-4 sm:p-6 space-y-5">
                        <OrderStatusStepper
                          currentStatus={order.status}
                          history={order.statusHistory}
                        />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
                          <div className="rounded-btn bg-cream-100/60 border border-maroon-700/10 p-4 space-y-1">
                            <h3 className="font-semibold text-maroon-700 mb-1.5">
                              Delivery Address
                            </h3>
                            <p className="font-semibold text-ink-900">{order.customer.fullName}</p>
                            <p className="text-ink-600 break-words">
                              {order.customer.addressLine}, {order.customer.villageOrCity}
                            </p>
                            <p className="text-ink-600">
                              {order.customer.district}, {order.customer.state} -{' '}
                              {order.customer.pinCode}
                            </p>
                            <p className="text-ink-600">Mobile: +91 {order.customer.mobile}</p>
                            {order.customer.deliveryInstructions && (
                              <p className="text-ink-600 italic mt-1">
                                Note: {order.customer.deliveryInstructions}
                              </p>
                            )}
                          </div>

                          <div className="rounded-btn bg-cream-100/60 border border-maroon-700/10 p-4 space-y-1.5">
                            <h3 className="font-semibold text-maroon-700 mb-1.5">
                              Payment &amp; Totals
                            </h3>
                            <div className="flex justify-between text-ink-600">
                              <span>Subtotal</span>
                              <span>{formatINR(order.subtotal)}</span>
                            </div>
                            {order.discountTotal > 0 && (
                              <div className="flex justify-between text-leaf-700">
                                <span>Discounts</span>
                                <span>-{formatINR(order.discountTotal)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-ink-600">
                              <span>Delivery</span>
                              <span>
                                {order.deliveryCharge === 0
                                  ? 'FREE'
                                  : formatINR(order.deliveryCharge)}
                              </span>
                            </div>
                            <div className="flex justify-between font-bold text-maroon-700 pt-1.5 border-t border-maroon-700/10">
                              <span>Grand Total</span>
                              <span>{formatINR(order.grandTotal)}</span>
                            </div>
                            <p className="text-xs text-ink-600 pt-1">
                              Payment: {order.paymentMethod} ({order.paymentStatus})
                            </p>
                          </div>
                        </div>

                        <div className="divide-y divide-maroon-700/10 rounded-btn bg-cream-100/50 border border-maroon-700/10 px-4">
                          {order.items.map((item, idx) => (
                            <OrderItemRow key={idx} item={item} />
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
