import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Home,
  MapPin,
  MessageCircle,
  Package,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { buildGenericWhatsAppUrl, formatINR } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { OtpLoginCard } from '../components/auth/OtpLoginCard';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { useStorefront } from '../context/StorefrontContext';
import { useToast } from '../context/ToastContext';

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Want to change items',
  'Incorrect delivery address',
  'Delivery taking too long',
  'Other',
] as const;

const TRACKING_STAGES = [
  {
    key: 'Order Received',
    label: 'Order Placed',
    subtitle: 'We have received your order.',
    icon: ShoppingBag,
    matchStatuses: ['Order Received'],
  },
  {
    key: 'Confirmed',
    label: 'Order Confirmed',
    subtitle: 'Your order has been confirmed by our kitchen.',
    icon: CheckCircle2,
    matchStatuses: ['Confirmed'],
  },
  {
    key: 'Preparing',
    label: 'Preparing',
    subtitle: 'Freshly preparing your traditional Andhra pickles.',
    icon: Package,
    matchStatuses: ['Preparing'],
  },
  {
    key: 'Shipped',
    label: 'Dispatched / Shipped',
    subtitle: 'Packed securely and handed over to our delivery partner.',
    icon: Truck,
    matchStatuses: ['Packed', 'Shipped'],
  },
  {
    key: 'Out for Delivery',
    label: 'Out for Delivery',
    subtitle: 'Your order is on the way to your doorstep.',
    icon: MapPin,
    matchStatuses: ['Out for Delivery'],
  },
  {
    key: 'Delivered',
    label: 'Delivered',
    subtitle: 'Order delivered. Enjoy your homemade pickles!',
    icon: Home,
    matchStatuses: ['Delivered'],
  },
] as const;

const STATUS_TO_STAGE_INDEX: Record<string, number> = {
  'Order Received': 0,
  Confirmed: 1,
  Preparing: 2,
  Packed: 3,
  Shipped: 3,
  'Out for Delivery': 4,
  Delivered: 5,
};

export const OrderTrackingPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { customer, isLoading: authLoading } = useCustomerAuth();
  const isAuthenticated = Boolean(customer);
  const { settings } = useStorefront();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedOrderNumber, setSelectedOrderNumber] = useState<string | null>(
    searchParams.get('orderNumber')
  );
  const [historyOpen, setHistoryOpen] = useState(false);

  // Cancellation modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [cancelComment, setCancelComment] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ['my-orders', customer?.id],
    queryFn: async () => {
      const { data } = await api.get<{ orders: OrderRecord[] }>('/orders/my');
      return data.orders || [];
    },
    enabled: isAuthenticated,
    staleTime: 30 * 1000,
  });

  const orders = ordersQuery.data || [];

  useEffect(() => {
    const qOrder = searchParams.get('orderNumber');
    if (qOrder) {
      setSelectedOrderNumber(qOrder);
    }
  }, [searchParams]);

  const selectedOrder = selectedOrderNumber
    ? orders.find((o) => o.orderNumber === selectedOrderNumber) || null
    : null;

  const openOrderDetail = (orderNumber: string) => {
    setSelectedOrderNumber(orderNumber);
    setHistoryOpen(false);
    setSearchParams({ orderNumber });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToList = () => {
    setSelectedOrderNumber(null);
    setSearchParams({});
  };

  const canCancelOrder =
    selectedOrder !== null &&
    ['Pending', 'Order Received', 'Confirmed', 'Awaiting Price Confirmation', 'Price Confirmed'].includes(
      String(selectedOrder.status)
    );
  const isPreparationStarted =
    selectedOrder !== null &&
    !canCancelOrder &&
    String(selectedOrder.status) !== 'Cancelled';

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !selectedReason) {
      showToast('Please select a cancellation reason.', 'error');
      return;
    }
    setCancelling(true);
    try {
      await api.post(`/orders/${encodeURIComponent(selectedOrder.orderNumber)}/cancel`, {
        reason: selectedReason,
        comment: cancelComment.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ['my-orders', customer?.id] });
      setCancelModalOpen(false);
      setSelectedReason('');
      setCancelComment('');
      showToast('Your order has been cancelled.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to cancel this order.'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const currentStageIndex = selectedOrder
    ? (STATUS_TO_STAGE_INDEX[selectedOrder.status] ?? 0)
    : -1;
  const isCancelled = selectedOrder?.status === 'Cancelled';

  const getStageTimestamp = (matchStatuses: readonly string[]) => {
    if (!selectedOrder?.statusHistory) return null;
    const entry = selectedOrder.statusHistory.find((h) => matchStatuses.includes(h.status));
    return entry ? entry.timestamp : null;
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-cream-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-maroon-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-cream-50 py-10 sm:py-14">
        <div className="max-w-lg mx-auto px-4">
          <OtpLoginCard
            title="Sign In to Track Your Orders"
            subtitle="Log in with your email OTP to automatically view and track all your orders."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream-50 py-8 sm:py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-maroon-700">
              Live Order Tracking
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-800 mt-1">
              {selectedOrder ? `Order ${selectedOrder.orderNumber}` : 'Track Your Orders'}
            </h1>
          </div>
          {selectedOrder ? (
            <button
              type="button"
              onClick={backToList}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-maroon-700 hover:underline"
            >
              <ArrowLeft className="w-4 h-4" /> Back to All Orders
            </button>
          ) : (
            <Link
              to="/my-orders"
              className="text-xs sm:text-sm font-semibold text-maroon-700 hover:underline"
            >
              View Full Order History →
            </Link>
          )}
        </div>

        {ordersQuery.isLoading && (
          <div className="rounded-card bg-white border border-maroon-700/12 p-8 text-center">
            <div className="w-8 h-8 border-4 border-maroon-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-ink-600">Loading your orders...</p>
          </div>
        )}

        {ordersQuery.isError && (
          <div className="rounded-card bg-nonveg-600/10 border border-nonveg-600/25 p-4 text-sm text-nonveg-600 font-medium">
            {getErrorMessage(ordersQuery.error, 'Unable to load your orders right now.')}
          </div>
        )}

        {/* Empty State */}
        {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && (
          <div className="rounded-card bg-white border border-maroon-700/12 p-8 sm:p-12 text-center shadow-warm-sm space-y-4">
            <div className="w-14 h-14 rounded-full bg-cream-100 text-maroon-700 flex items-center justify-center mx-auto">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <h2 className="font-heading text-xl font-bold text-maroon-800">No Orders Yet</h2>
            <p className="text-sm text-ink-600 max-w-md mx-auto">
              You haven&apos;t placed any orders yet. Explore our authentic homemade Andhra pickles and place your first order!
            </p>
            <Link to="/shop" className="inline-block">
              <Button variant="primary" size="lg">
                Shop Pickles
              </Button>
            </Link>
          </div>
        )}

        {/* Order Cards List */}
        {!ordersQuery.isLoading && !selectedOrder && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((ord) => {
              const firstItem = ord.items[0];
              const extraCount = ord.items.length - 1;
              const isOrdCancelled = ord.status === 'Cancelled';

              return (
                <div
                  key={ord.orderNumber}
                  className="rounded-card bg-white border border-maroon-700/12 p-4 sm:p-5 shadow-warm-sm hover:shadow-warm transition-shadow"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-maroon-700/10">
                    <div>
                      <p className="text-xs font-bold text-maroon-800">{ord.orderNumber}</p>
                      <p className="text-[11px] text-ink-500">
                        Placed on{' '}
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-pill px-2.5 py-1 text-[11px] font-bold ${
                        isOrdCancelled
                          ? 'bg-nonveg-600/10 text-nonveg-600'
                          : 'bg-veg-600/10 text-veg-700'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>

                  <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      {firstItem?.imageUrl ? (
                        <img
                          src={firstItem.imageUrl}
                          alt={firstItem.productName}
                          className="w-16 h-16 rounded-btn object-cover border border-maroon-700/15 bg-cream-50 shrink-0"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-btn border border-maroon-700/15 bg-cream-100 flex items-center justify-center text-maroon-700 shrink-0">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink-900 truncate">
                          {firstItem?.productName || 'Order Items'}
                          {extraCount > 0 ? ` + ${extraCount} more` : ''}
                        </p>
                        {firstItem && (
                          <p className="text-xs text-ink-600 mt-0.5">
                            {firstItem.packSizeLabel ? `${firstItem.packSizeLabel} • ` : ''}Qty:{' '}
                            {firstItem.quantity}
                            {firstItem.selectedCustomizations?.length
                              ? ` • ${firstItem.selectedCustomizations
                                  .map((c) => c.selectedValues.join(', '))
                                  .join(', ')}`
                              : ''}
                          </p>
                        )}
                        <p className="text-xs text-ink-500 mt-1">
                          {isOrdCancelled
                            ? 'Order Cancelled'
                            : ord.expectedDeliveryDate
                              ? `Expected delivery: ${new Date(
                                  ord.expectedDeliveryDate
                                ).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                })}`
                              : 'Estimated delivery: 3–5 business days'}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <p className="text-base font-bold text-ink-900">
                        {ord.hasUnconfirmedItems
                          ? 'Price to be confirmed by store'
                          : formatINR(ord.grandTotal)}
                      </p>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openOrderDetail(ord.orderNumber)}
                      >
                        Track Order
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Selected Order Detailed Timeline */}
        {selectedOrder && (
          <div className="space-y-6 animate-fade-in">
            {/* Top Summary Banner */}
            <div className="rounded-card bg-white border border-maroon-700/12 p-5 sm:p-6 shadow-warm-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-maroon-700/10">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                    Order ID
                  </p>
                  <p className="font-heading text-xl sm:text-2xl font-bold text-maroon-800">
                    {selectedOrder.orderNumber}
                  </p>
                  <p className="text-xs text-ink-600 mt-0.5">
                    Placed on{' '}
                    {new Date(selectedOrder.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-ink-500">Order Total</p>
                    <p className="text-lg font-bold text-ink-900">
                      {selectedOrder.hasUnconfirmedItems
                        ? 'Price to be confirmed by store'
                        : formatINR(selectedOrder.grandTotal)}
                    </p>
                  </div>
                  {canCancelOrder && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setCancelModalOpen(true)}
                      className="border-nonveg-600/30 text-nonveg-600 hover:bg-nonveg-600/10"
                    >
                      <XCircle className="w-4 h-4" /> Cancel Order
                    </Button>
                  )}
                </div>
              </div>

              {isPreparationStarted && (
                <div className="mt-3 rounded-btn bg-cream-100 border border-gold-500/30 px-4 py-3 text-xs text-ink-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Your order is now being prepared. Cancellation is no longer available. Please contact our store if you need assistance.
                  </span>
                  {settings.whatsappNumber && (
                    <a
                      href={buildGenericWhatsAppUrl(
                        settings.whatsappNumber,
                        `Hello! I need assistance with my order ${selectedOrder.orderNumber}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-veg-700 hover:underline shrink-0"
                    >
                      Contact on WhatsApp →
                    </a>
                  )}
                </div>
              )}

              {!isCancelled && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-btn bg-veg-600/8 border border-veg-600/25 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-5 h-5 text-veg-600 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-veg-700 uppercase tracking-wide">
                        {selectedOrder.status === 'Delivered' ? 'Delivered' : 'Estimated Delivery'}
                      </p>
                      <p className="text-sm font-bold text-ink-900">
                        {selectedOrder.expectedDeliveryDate
                          ? new Date(selectedOrder.expectedDeliveryDate).toLocaleDateString(
                              'en-IN',
                              {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              }
                            )
                          : 'Within 3–5 business days'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-pill bg-veg-600 px-3 py-1 text-xs font-semibold text-white">
                    {selectedOrder.status}
                  </span>
                </div>
              )}

              {isCancelled && (
                <div className="mt-4 rounded-btn bg-nonveg-600/10 border border-nonveg-600/25 p-4 space-y-1">
                  <div className="flex items-center gap-2 text-nonveg-600 font-bold text-sm">
                    <XCircle className="w-5 h-5" />
                    Order Cancelled
                  </div>
                  {selectedOrder.cancellationReason && (
                    <p className="text-xs text-ink-800">
                      <span className="font-semibold">Reason:</span>{' '}
                      {selectedOrder.cancellationReason}
                    </p>
                  )}
                  {selectedOrder.cancellationComment && (
                    <p className="text-xs text-ink-600">
                      <span className="font-semibold">Comments:</span>{' '}
                      {selectedOrder.cancellationComment}
                    </p>
                  )}
                  {selectedOrder.cancelledAt && (
                    <p className="text-[11px] text-ink-500">
                      Cancelled on {new Date(selectedOrder.cancelledAt).toLocaleString('en-IN')}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Vertical 6-Stage Timeline */}
            {!isCancelled && (
              <div className="rounded-card bg-white border border-maroon-700/12 p-5 sm:p-6 shadow-warm-sm">
                <h2 className="font-heading text-lg font-bold text-maroon-800 mb-5">
                  Delivery Progress
                </h2>

                <div className="relative space-y-0">
                  {TRACKING_STAGES.map((stage, idx) => {
                    const Icon = stage.icon;
                    const isCompleted =
                      idx < currentStageIndex || selectedOrder.status === 'Delivered';
                    const isCurrent =
                      idx === currentStageIndex && selectedOrder.status !== 'Delivered';
                    const isLast = idx === TRACKING_STAGES.length - 1;
                    const ts = getStageTimestamp(stage.matchStatuses);

                    return (
                      <div key={stage.key} className="relative flex gap-4 pb-7 last:pb-0">
                        {!isLast && (
                          <div
                            className={`absolute left-5 top-10 bottom-0 w-0.5 transition-colors duration-300 ${
                              isCompleted ? 'bg-veg-600' : 'bg-cream-200'
                            }`}
                          />
                        )}

                        <div
                          className={`relative z-10 flex items-center justify-center rounded-full shrink-0 transition-all duration-300 ${
                            isCurrent
                              ? 'w-11 h-11 bg-veg-600 text-white ring-4 ring-veg-600/20 shadow-md scale-105'
                              : isCompleted
                                ? 'w-10 h-10 bg-veg-600 text-white'
                                : 'w-10 h-10 bg-cream-200 text-ink-400'
                          }`}
                        >
                          {isCompleted && !isCurrent ? (
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          ) : (
                            <Icon className={isCurrent ? 'w-5 h-5' : 'w-4 h-4'} />
                          )}
                        </div>

                        <div
                          className={`flex-1 rounded-btn px-3.5 py-2.5 transition-colors ${
                            isCurrent
                              ? 'bg-veg-600/10 border border-veg-600/30'
                              : 'bg-transparent'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <p
                                className={`text-sm font-bold ${
                                  isCompleted || isCurrent ? 'text-ink-900' : 'text-ink-400'
                                }`}
                              >
                                {stage.label}
                              </p>
                              {isCurrent && (
                                <span className="rounded-pill bg-veg-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                  Current Status
                                </span>
                              )}
                            </div>
                            {ts && (isCompleted || isCurrent) && (
                              <span className="text-[11px] font-medium text-ink-500">
                                {new Date(ts).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs mt-0.5 ${
                              isCompleted || isCurrent ? 'text-ink-600' : 'text-ink-400'
                            }`}
                          >
                            {stage.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Delivery Address & COD Payment Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-card bg-white border border-maroon-700/12 p-5 shadow-warm-sm space-y-2">
                <h3 className="font-heading text-sm font-bold text-maroon-800 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-maroon-700" /> Delivery Address
                </h3>
                <p className="text-sm font-semibold text-ink-900">
                  {selectedOrder.customer.fullName}
                </p>
                <p className="text-xs text-ink-600 leading-relaxed">
                  {selectedOrder.customer.addressLine
                    ? `${selectedOrder.customer.addressLine}, `
                    : ''}
                  {selectedOrder.customer.villageOrCity}, {selectedOrder.customer.district},{' '}
                  {selectedOrder.customer.state} – {selectedOrder.customer.pinCode}
                </p>
              </div>

              <div className="rounded-card bg-white border border-maroon-700/12 p-5 shadow-warm-sm space-y-2">
                <h3 className="font-heading text-sm font-bold text-maroon-800">
                  Payment &amp; Order Summary
                </h3>
                <div className="text-xs text-ink-700 space-y-1">
                  <p>
                    <span className="font-semibold">Payment Method:</span>{' '}
                    {selectedOrder.paymentMethod === 'COD'
                      ? 'Cash on Delivery (COD)'
                      : selectedOrder.paymentMethod}
                  </p>
                  <p>
                    <span className="font-semibold">Payment Status:</span>{' '}
                    {selectedOrder.paymentStatus}
                  </p>
                  {!selectedOrder.hasUnconfirmedItems && (
                    <>
                      <p>
                        <span className="font-semibold">Product Total:</span>{' '}
                        {formatINR(selectedOrder.subtotal)}
                      </p>
                      <p>
                        <span className="font-semibold">Delivery Charges:</span>{' '}
                        {formatINR(selectedOrder.deliveryCharge)}
                      </p>
                    </>
                  )}
                  <p>
                    <span className="font-semibold">Final Order Total:</span>{' '}
                    <span className="font-bold text-maroon-800">
                      {selectedOrder.hasUnconfirmedItems
                        ? 'Price to be confirmed by store'
                        : formatINR(selectedOrder.grandTotal)}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Ordered Products */}
            <div className="rounded-card bg-white border border-maroon-700/12 p-5 sm:p-6 shadow-warm-sm space-y-4">
              <h3 className="font-heading text-base font-bold text-maroon-800">
                Items in This Order ({selectedOrder.items.length})
              </h3>
              <div className="divide-y divide-maroon-700/10">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3.5">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="w-16 h-16 rounded-btn object-cover border border-maroon-700/15 bg-cream-50 shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-btn border border-maroon-700/15 bg-cream-100 flex items-center justify-center text-maroon-700 shrink-0">
                        <Package className="w-6 h-6" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {item.foodType && <FoodTypeBadge foodType={item.foodType} />}
                          <p className="text-sm font-bold text-ink-900 truncate">
                            {item.productName}
                          </p>
                        </div>
                        <p className="text-sm font-bold text-ink-900 shrink-0">
                          {item.priceRequiresConfirmation
                            ? 'Price Pending'
                            : formatINR(item.lineTotal)}
                        </p>
                      </div>
                      <p className="text-xs text-ink-600 mt-0.5">
                        {item.packSizeLabel ? `${item.packSizeLabel} • ` : ''}Qty: {item.quantity}
                      </p>
                      {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                        <p className="text-xs text-maroon-700 mt-1">
                          {item.selectedCustomizations
                            .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                            .join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Expandable Order Status History */}
            <div className="rounded-card bg-white border border-maroon-700/12 shadow-warm-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-cream-50 transition-colors"
              >
                <span className="font-heading text-sm font-bold text-maroon-800">
                  Order Status History ({selectedOrder.statusHistory.length})
                </span>
                {historyOpen ? (
                  <ChevronUp className="w-4 h-4 text-maroon-700" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-maroon-700" />
                )}
              </button>
              {historyOpen && (
                <div className="px-5 pb-5 border-t border-maroon-700/10 pt-4">
                  <ul className="space-y-3 text-xs">
                    {[...selectedOrder.statusHistory].reverse().map((h, i) => (
                      <li key={i} className="border-l-2 border-veg-600 pl-3">
                        <p className="font-bold text-ink-900">{h.status}</p>
                        {h.note && <p className="text-ink-600 mt-0.5">{h.note}</p>}
                        <p className="text-ink-500 mt-0.5">
                          {new Date(h.timestamp).toLocaleString('en-IN')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {settings.whatsappNumber && (
              <div className="flex justify-end">
                <a
                  href={buildGenericWhatsAppUrl(
                    settings.whatsappNumber,
                    `Hello! I need an update on my order ${selectedOrder.orderNumber}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="secondary" size="sm">
                    <MessageCircle className="w-4 h-4" /> Need Help on WhatsApp
                  </Button>
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customer Order Cancellation Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => !cancelling && setCancelModalOpen(false)}
        title="Why are you cancelling this order?"
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <p className="text-xs text-ink-600">
            Please select a reason below. Orders can only be cancelled before preparation begins.
          </p>

          <div className="space-y-2">
            {CANCEL_REASONS.map((reason) => (
              <label
                key={reason}
                className={`flex items-center gap-3 rounded-btn border p-3 text-sm cursor-pointer transition-colors ${
                  selectedReason === reason
                    ? 'border-maroon-700 bg-maroon-700/5 font-semibold text-maroon-800'
                    : 'border-maroon-700/15 hover:bg-cream-50'
                }`}
              >
                <input
                  type="radio"
                  name="cancelReason"
                  value={reason}
                  checked={selectedReason === reason}
                  onChange={() => setSelectedReason(reason)}
                  className="w-4 h-4 accent-maroon-700"
                />
                <span>{reason}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-700 mb-1">
              Additional Comments (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={cancelComment}
              onChange={(e) => setCancelComment(e.target.value)}
              placeholder="Share any additional details..."
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-maroon-700/25"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={cancelling}
              onClick={() => setCancelModalOpen(false)}
            >
              Keep Order
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={cancelling}
              disabled={!selectedReason}
            >
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
