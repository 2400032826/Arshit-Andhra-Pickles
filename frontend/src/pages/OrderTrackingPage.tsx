import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  PackageSearch,
  MessageCircle,
  Calendar,
  MapPin,
  CreditCard,
  Package,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { useStorefront } from '../context/StorefrontContext';
import { Button } from '../components/ui/Button';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { EmptyState } from '../components/ui/EmptyState';
import { OrderStatusStepper, getOrderStatusBadgeClass } from '../components/ui/OrderStatusStepper';
import { OrderItemRow } from '../components/ui/OrderItemRow';
import {
  buildGenericWhatsAppUrl,
  formatDateIST,
  formatDateOnlyIST,
  formatINR,
  normalizeIndianMobile,
} from '../lib/utils';

const schema = z.object({
  orderNumber: z.string().trim().min(5, 'Enter your Order Number (e.g. ARP-20261206-0001)'),
  mobile: z
    .string()
    .trim()
    .transform(normalizeIndianMobile)
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Enter the 10-digit mobile number used during checkout',
    }),
});

type TrackForm = z.infer<typeof schema>;

export const OrderTrackingPage: React.FC = () => {
  const { customer, isLoading: authLoading } = useCustomerAuth();
  const { settings } = useStorefront();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryOrderNumber = searchParams.get('order')?.trim().toUpperCase() || '';

  const [guestTrackedOrder, setGuestTrackedOrder] = useState<OrderRecord | null>(null);
  const [storeWhatsapp, setStoreWhatsapp] = useState(settings.whatsappNumber || '8884479045');
  const [errorMsg, setErrorMsg] = useState('');
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [showGuestFormForAuthed, setShowGuestFormForAuthed] = useState(false);

  // Load authenticated customer's orders directly so they don't need to enter order # + mobile
  const myOrdersQuery = useQuery({
    queryKey: ['my-orders', customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      const { data } = await api.get<{ orders: OrderRecord[] }>('/orders/my');
      return data.orders;
    },
  });

  const selectedOrderNumber =
    queryOrderNumber || myOrdersQuery.data?.[0]?.orderNumber || '';

  // Also verify single-order endpoint when an explicit order query param or selection is active
  const myOrderDetailQuery = useQuery({
    queryKey: ['my-order-detail', customer?.id, selectedOrderNumber],
    enabled: Boolean(customer && selectedOrderNumber && !guestTrackedOrder),
    queryFn: async () => {
      const { data } = await api.get<{ order: OrderRecord; storeWhatsapp: string }>(
        `/orders/my/${encodeURIComponent(selectedOrderNumber)}`
      );
      return data;
    },
  });

  useEffect(() => {
    if (settings.whatsappNumber) {
      setStoreWhatsapp(settings.whatsappNumber);
    }
  }, [settings.whatsappNumber]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TrackForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      orderNumber: queryOrderNumber || '',
    },
  });

  const onGuestSubmit = async (values: TrackForm) => {
    setLoadingGuest(true);
    setErrorMsg('');
    setGuestTrackedOrder(null);
    try {
      const { data } = await api.post<{ order: OrderRecord; storeWhatsapp: string }>(
        '/orders/track',
        values
      );
      setGuestTrackedOrder(data.order);
      if (data.storeWhatsapp) setStoreWhatsapp(data.storeWhatsapp);
    } catch (err) {
      setErrorMsg(
        getErrorMessage(
          err,
          'No matching order found. Please verify your Order Number and Mobile Number.'
        )
      );
    } finally {
      setLoadingGuest(false);
    }
  };

  const activeOrder: OrderRecord | null =
    guestTrackedOrder || myOrderDetailQuery.data?.order || null;
  const activeWhatsapp = myOrderDetailQuery.data?.storeWhatsapp || storeWhatsapp;

  const myOrders = myOrdersQuery.data || [];

  const handleSelectMyOrder = (orderNumber: string) => {
    setGuestTrackedOrder(null);
    setErrorMsg('');
    setSearchParams({ order: orderNumber }, { replace: true });
  };

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-14 pb-24 md:pb-14">
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="max-w-2xl mx-auto text-center space-y-3 mb-8">
        <div className="w-12 h-12 mx-auto rounded-full bg-maroon-700/10 text-maroon-700 flex items-center justify-center">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          Track Your Pickle Order
        </h1>
        <p className="text-sm sm:text-base text-ink-600">
          {customer
            ? 'Select any of your recent orders below to view live preparation, dispatch, and delivery stages.'
            : 'Enter both your Order Number and 10-digit Mobile Number used at checkout to check live delivery updates.'}
        </p>
        <OrnamentalDivider />
      </div>

      {/* Authenticated Customer Orders Selector */}
      {!authLoading && customer && (
        <div className="max-w-4xl mx-auto mb-8 space-y-4">
          {myOrdersQuery.isLoading ? (
            <div className="h-28 rounded-card skeleton-shimmer" />
          ) : myOrders.length === 0 ? (
            <EmptyState
              icon={<Package className="w-7 h-7" />}
              title="No orders found in your account"
              description="Once you place an order while signed in, you can track all stages right here without entering your details again."
              action={
                <Link to="/shop">
                  <Button variant="primary">Shop Pickles</Button>
                </Link>
              }
            />
          ) : (
            <div className="rounded-card bg-cream-100/70 border border-gold-500/30 p-4 sm:p-5 space-y-3 shadow-warm-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-base sm:text-lg font-bold text-maroon-700">
                  Your Orders ({myOrders.length})
                </h2>
                <Link
                  to="/my-orders"
                  className="text-xs font-semibold text-maroon-700 hover:underline"
                >
                  Open Full Order History
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {myOrders.map((ord) => {
                  const isSelected =
                    !guestTrackedOrder && ord.orderNumber === selectedOrderNumber;
                  return (
                    <button
                      key={ord._id}
                      type="button"
                      onClick={() => handleSelectMyOrder(ord.orderNumber)}
                      className={`text-left rounded-btn border p-3 transition-all min-h-[68px] ${
                        isSelected
                          ? 'bg-cream-50 border-maroon-700 ring-1 ring-maroon-700/25 shadow-warm-sm'
                          : 'bg-cream-50/75 border-maroon-700/15 hover:border-maroon-700/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs sm:text-sm text-maroon-700 truncate">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`rounded-pill px-2 py-0.5 text-[10px] font-bold shrink-0 ${getOrderStatusBadgeClass(
                            ord.status
                          )}`}
                        >
                          {ord.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-600 mt-1">
                        {formatDateOnlyIST(ord.createdAt)} • {formatINR(ord.grandTotal)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowGuestFormForAuthed((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline min-h-[40px] px-3"
            >
              {showGuestFormForAuthed ? (
                <>
                  Hide Order # &amp; Mobile Lookup <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Track another order by Order # &amp; Mobile{' '}
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Public Guest Lookup Form (Always visible when logged out, toggleable when logged in) */}
      {(!customer || showGuestFormForAuthed) && (
        <form
          onSubmit={handleSubmit(onGuestSubmit)}
          className="max-w-xl mx-auto rounded-card bg-cream-100/70 border border-gold-500/30 p-5 sm:p-7 shadow-warm space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Order Number *
            </label>
            <input
              type="text"
              placeholder="e.g. ARP-20261206-0001"
              {...register('orderNumber')}
              className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-base sm:text-sm uppercase focus:border-maroon-700 focus:outline-none"
            />
            {errors.orderNumber && (
              <p className="text-xs text-nonveg-600 mt-1">{errors.orderNumber.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Mobile Number *
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={14}
              placeholder="10-digit mobile number"
              {...register('mobile')}
              className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-base sm:text-sm focus:border-maroon-700 focus:outline-none"
            />
            {errors.mobile && (
              <p className="text-xs text-nonveg-600 mt-1">{errors.mobile.message}</p>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/25 p-3 text-sm text-nonveg-600"
            >
              {errorMsg}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loadingGuest}>
            Check Order Status
          </Button>

          {!customer && (
            <p className="text-xs text-ink-600 text-center pt-1">
              Have an account?{' '}
              <Link to="/account" className="text-maroon-700 font-semibold hover:underline">
                Sign in once
              </Link>{' '}
              to see all your orders automatically for 24 hours.
            </p>
          )}
        </form>
      )}

      {/* Tracking Result Details */}
      {customer && selectedOrderNumber && myOrderDetailQuery.isLoading && !guestTrackedOrder && (
        <div className="max-w-4xl mx-auto mt-6 h-80 rounded-card skeleton-shimmer" />
      )}

      {customer && queryOrderNumber && myOrderDetailQuery.isError && !guestTrackedOrder && (
        <div
          role="alert"
          className="max-w-xl mx-auto mt-6 rounded-card bg-nonveg-600/10 border border-nonveg-600/30 p-4 text-sm text-nonveg-600 text-center"
        >
          {getErrorMessage(myOrderDetailQuery.error, 'Order not found for your account.')}
        </div>
      )}

      {activeOrder && (
        <div className="max-w-4xl mx-auto mt-8 rounded-card bg-cream-50 border border-gold-500/35 p-4 sm:p-8 shadow-warm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-maroon-700/15 pb-4">
            <div className="min-w-0">
              <span className="text-xs text-ink-600 block">Order Number</span>
              <h2 className="font-heading text-2xl font-bold text-maroon-700 break-all">
                {activeOrder.orderNumber}
              </h2>
              <p className="text-xs text-ink-600 mt-1">
                Placed on {formatDateIST(activeOrder.createdAt)}
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <span
                className={`inline-block rounded-pill px-4 py-1 text-xs font-bold ${getOrderStatusBadgeClass(
                  activeOrder.status
                )}`}
              >
                {activeOrder.status}
              </span>
              <p className="text-sm font-bold text-ink-900 mt-1.5">
                Total: {formatINR(activeOrder.grandTotal)}
              </p>
            </div>
          </div>

          {/* Expected Delivery, Address & Payment Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs sm:text-sm">
            <div className="rounded-btn bg-cream-100/70 border border-maroon-700/10 p-3.5 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700">
                <Calendar className="w-3.5 h-3.5 shrink-0" /> Expected Delivery
              </span>
              <p className="font-bold text-ink-900">
                {activeOrder.expectedDeliveryDate
                  ? formatDateOnlyIST(activeOrder.expectedDeliveryDate)
                  : 'To be confirmed by store'}
              </p>
            </div>

            <div className="rounded-btn bg-cream-100/70 border border-maroon-700/10 p-3.5 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> Delivery Address
              </span>
              <p className="font-semibold text-ink-900">{activeOrder.customer.fullName}</p>
              <p className="text-ink-600 text-xs break-words">
                {activeOrder.customer.addressLine
                  ? `${activeOrder.customer.addressLine}, `
                  : ''}
                {activeOrder.customer.villageOrCity}
                {activeOrder.customer.district ? `, ${activeOrder.customer.district}` : ''},{' '}
                {activeOrder.customer.state}
                {activeOrder.customer.pinCode ? ` - ${activeOrder.customer.pinCode}` : ''}
              </p>
            </div>

            <div className="rounded-btn bg-cream-100/70 border border-maroon-700/10 p-3.5 space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700">
                <CreditCard className="w-3.5 h-3.5 shrink-0" /> Payment Details
              </span>
              <p className="font-semibold text-ink-900">{activeOrder.paymentMethod}</p>
              <p className="text-xs text-ink-600">Status: {activeOrder.paymentStatus}</p>
            </div>
          </div>

          <OrderStatusStepper
            currentStatus={activeOrder.status}
            history={activeOrder.statusHistory}
          />

          <div className="space-y-3 pt-2">
            <h3 className="font-heading text-lg font-semibold text-maroon-700">
              Ordered Products
            </h3>
            <div className="divide-y divide-maroon-700/10 rounded-btn bg-cream-100/50 border border-maroon-700/10 px-4">
              {activeOrder.items.map((item, idx) => (
                <OrderItemRow key={idx} item={item} />
              ))}
            </div>
          </div>

          <div className="pt-2 text-center">
            <a
              href={buildGenericWhatsAppUrl(
                activeWhatsapp,
                `Hello Sri Arshith Andhra Pickles, I have a question regarding my order ${activeOrder.orderNumber}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="secondary" size="sm">
                <MessageCircle className="w-4 h-4" />
                Ask About This Order on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
