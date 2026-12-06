import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PackageSearch, MessageCircle } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord } from '../types';
import { Button } from '../components/ui/Button';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { OrderStatusStepper } from '../components/ui/OrderStatusStepper';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { buildGenericWhatsAppUrl, formatDateIST, formatINR } from '../lib/utils';

const schema = z.object({
  orderNumber: z.string().trim().min(5, 'Enter your Order Number (e.g. ARP-20261206-0001)'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter the 10-digit mobile number used during checkout'),
});

type TrackForm = z.infer<typeof schema>;

export const OrderTrackingPage: React.FC = () => {
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [storeWhatsapp, setStoreWhatsapp] = useState('8884479045');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TrackForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: TrackForm) => {
    setLoading(true);
    setErrorMsg('');
    setTrackedOrder(null);
    try {
      const { data } = await api.post<{ order: OrderRecord; storeWhatsapp: string }>(
        '/orders/track',
        values
      );
      setTrackedOrder(data.order);
      if (data.storeWhatsapp) setStoreWhatsapp(data.storeWhatsapp);
    } catch (err) {
      setErrorMsg(
        getErrorMessage(
          err,
          'No matching order found. Please verify your Order Number and Mobile Number.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-14">
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="max-w-xl mx-auto text-center space-y-3 mb-8">
        <div className="w-12 h-12 mx-auto rounded-full bg-maroon-700/10 text-maroon-700 flex items-center justify-center">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          Track Your Pickle Order
        </h1>
        <p className="text-sm sm:text-base text-ink-600">
          Enter both your Order Number and the 10-digit Mobile Number used at checkout to check live preparation and dispatch updates.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="max-w-xl mx-auto rounded-card bg-cream-100/70 border border-gold-500/30 p-6 sm:p-7 shadow-warm space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-ink-900 mb-1">
            Order Number *
          </label>
          <input
            type="text"
            placeholder="e.g. ARP-20261206-0001"
            {...register('orderNumber')}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm uppercase focus:border-maroon-700 focus:outline-none"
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
            maxLength={10}
            placeholder="10-digit mobile number"
            {...register('mobile')}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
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

        <Button type="submit" variant="primary" size="lg" fullWidth isLoading={loading}>
          Check Order Status
        </Button>
      </form>

      {trackedOrder && (
        <div className="max-w-4xl mx-auto mt-10 rounded-card bg-cream-50 border border-gold-500/35 p-6 sm:p-8 shadow-warm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-maroon-700/15 pb-4">
            <div>
              <span className="text-xs text-ink-600">Order Number</span>
              <h2 className="font-heading text-2xl font-bold text-maroon-700">
                {trackedOrder.orderNumber}
              </h2>
              <p className="text-xs text-ink-600 mt-0.5">
                Placed on {formatDateIST(trackedOrder.createdAt)} •{' '}
                {trackedOrder.customer.villageOrCity}, {trackedOrder.customer.state}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <span className="inline-block rounded-pill bg-maroon-700 text-cream-50 px-4 py-1 text-xs font-bold">
                {trackedOrder.status}
              </span>
              <p className="text-sm font-bold text-ink-900 mt-1.5">
                Total: {formatINR(trackedOrder.grandTotal)} ({trackedOrder.paymentMethod})
              </p>
            </div>
          </div>

          <OrderStatusStepper
            currentStatus={trackedOrder.status}
            history={trackedOrder.statusHistory}
          />

          <div className="space-y-3 pt-2">
            <h3 className="font-heading text-lg font-semibold text-maroon-700">Items Ordered</h3>
            <div className="divide-y divide-maroon-700/10 rounded-btn bg-cream-100/50 border border-maroon-700/10 px-4">
              {trackedOrder.items.map((item, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <FoodTypeBadge foodType={item.foodType} compact />
                    <div>
                      <span className="font-semibold text-ink-900">{item.productName}</span>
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

          <div className="pt-2 text-center">
            <a
              href={buildGenericWhatsAppUrl(
                storeWhatsapp,
                `Hello Arshit Andhra Pickles, I have a question regarding my order ${trackedOrder.orderNumber}.`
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
