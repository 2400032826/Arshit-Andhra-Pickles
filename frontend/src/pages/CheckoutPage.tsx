import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Lock, ShieldCheck } from 'lucide-react';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import { OrderRecord } from '../types';
import { useCart } from '../context/CartContext';
import { useStorefront } from '../context/StorefrontContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../lib/utils';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { OtpLoginCard } from '../components/auth/OtpLoginCard';

const normalizeMobile = (raw: string): string => {
  let digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.trim();
};

const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required (min 2 characters)').max(100),
  mobile: z
    .string()
    .trim()
    .transform(normalizeMobile)
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Enter a valid 10-digit Indian mobile number',
    }),
  addressLine: z
    .string()
    .trim()
    .min(5, 'Enter house no., street, and landmark (min 5 characters)')
    .max(300),
  villageOrCity: z.string().trim().min(2, 'Village / City is required').max(100),
  district: z.string().trim().min(2, 'District is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
  deliveryInstructions: z.string().trim().max(400).optional(),
  paymentMethod: z.enum(['COD', 'UPI']),
  upiReference: z.string().trim().max(100).optional(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

const generateIdempotencyKey = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `aap-${crypto.randomUUID()}`
    : `aap-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const CheckoutPage: React.FC = () => {
  const { items, totals, clearCart } = useCart();
  const { settings } = useStorefront();
  const { customer, isLoading: authLoading } = useCustomerAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrorBanner, setServerErrorBanner] = useState('');
  const [idempotencyKey] = useState(generateIdempotencyKey);

  const defaultPayment = settings.paymentConfig.codEnabled ? 'COD' : 'UPI';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onBlur',
    defaultValues: {
      state: 'Andhra Pradesh',
      paymentMethod: defaultPayment,
    },
  });

  useEffect(() => {
    if (customer?.name) setValue('fullName', customer.name);
    if (customer?.mobile) setValue('mobile', customer.mobile);
  }, [customer, setValue]);

  const fullNameVal = watch('fullName');
  const mobileVal = watch('mobile');
  const addressVal = watch('addressLine');
  const pinVal = watch('pinCode');
  const paymentMethod = watch('paymentMethod');

  const stepProgress = useMemo(() => {
    const step1Done = Boolean(
      fullNameVal?.length >= 2 && /^[6-9]\d{9}$/.test(normalizeMobile(mobileVal || ''))
    );
    const step2Done = Boolean(addressVal?.length >= 5 && /^\d{6}$/.test(pinVal || ''));
    return { step1Done, step2Done };
  }, [fullNameVal, mobileVal, addressVal, pinVal]);

  if (items.length === 0) {
    return (
      <div className="max-w-container mx-auto px-4 sm:px-6 py-14">
        <EmptyState
          title="No items to checkout"
          description="Add some delicious Andhra pickles to your basket before proceeding to checkout."
          action={
            <Link to="/shop">
              <Button variant="primary">Shop Pickles</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const belowMinimum =
    settings.minimumOrderAmount > 0 &&
    !totals.hasUnconfirmedItems &&
    totals.subtotal < settings.minimumOrderAmount;

  const onSubmit = async (values: CheckoutFormValues) => {
    if (submitting || !customer) return;
    if (belowMinimum) {
      showToast(`Minimum order amount is ${formatINR(settings.minimumOrderAmount)}.`, 'error');
      return;
    }

    setSubmitting(true);
    setServerErrorBanner('');
    try {
      const cleanInstructions = values.deliveryInstructions?.trim();
      const cleanUpiRef = values.upiReference?.trim();

      const payload = {
        idempotencyKey,
        customer: {
          fullName: values.fullName.trim(),
          mobile: normalizeMobile(values.mobile),
          addressLine: values.addressLine.trim(),
          villageOrCity: values.villageOrCity.trim(),
          district: values.district.trim(),
          state: values.state.trim(),
          pinCode: values.pinCode.trim(),
          ...(cleanInstructions ? { deliveryInstructions: cleanInstructions } : {}),
        },
        items: items.map((i) => ({
          isCustomRequest: Boolean(i.isCustomRequest),
          ...(i.productId ? { productId: i.productId } : {}),
          ...(i.packSizeLabel ? { packSizeLabel: i.packSizeLabel } : {}),
          quantity: i.quantity,
          selectedCustomizations: (i.selectedCustomizations || []).map((c) => ({
            ...(c.optionId ? { optionId: c.optionId } : {}),
            selectedValues: c.selectedValues || [],
          })),
          ...(i.isCustomRequest && i.customRequestDetails
            ? {
                customRequestDetails: {
                  ...i.customRequestDetails,
                  instructions: i.customRequestDetails.instructions?.trim() || undefined,
                },
              }
            : {}),
        })),
        paymentMethod: values.paymentMethod,
        ...(values.paymentMethod === 'UPI' && cleanUpiRef ? { upiReference: cleanUpiRef } : {}),
      };

      const { data } = await api.post<{
        order: OrderRecord;
        whatsappUrl: string;
        whatsappMessage: string;
      }>('/orders', payload, {
        headers: { 'X-Idempotency-Key': idempotencyKey },
      });

      sessionStorage.setItem(
        `order_confirmation_${data.order.orderNumber}`,
        JSON.stringify(data)
      );
      clearCart();
      navigate(`/order-confirmation/${data.order.orderNumber}`, { state: data });
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      const validFields = new Set([
        'fullName',
        'mobile',
        'addressLine',
        'villageOrCity',
        'district',
        'state',
        'pinCode',
        'deliveryInstructions',
        'paymentMethod',
        'upiReference',
      ]);

      for (const fe of fieldErrors) {
        const shortField = fe.field.replace(/^customer\./, '') as keyof CheckoutFormValues;
        if (validFields.has(shortField)) {
          setError(shortField, { type: 'server', message: fe.message });
        }
      }

      const msg = getErrorMessage(err, 'Could not place order. Please check your details.');
      setServerErrorBanner(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const SummaryContent = (
    <div className="space-y-4">
      <ul className="divide-y divide-maroon-700/10 max-h-64 overflow-y-auto pr-1">
        {items.map((item) => {
          const extra = item.selectedCustomizations.reduce((s, c) => s + c.extraCharge, 0);
          const line = (item.unitOfferPrice + extra) * item.quantity;
          return (
            <li key={item.cartItemId} className="py-2.5 flex justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-ink-900">{item.productName}</p>
                <p className="text-xs text-ink-600">
                  {item.packSizeLabel} × {item.quantity}
                </p>
              </div>
              <span className="font-semibold text-maroon-700 shrink-0">
                {item.priceRequiresConfirmation ? 'Requires confirmation' : formatINR(line)}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-maroon-700/15 pt-3 space-y-2 text-sm">
        <div className="flex justify-between text-ink-600">
          <span>Subtotal</span>
          <span className="font-medium text-ink-900">{formatINR(totals.subtotal)}</span>
        </div>
        {totals.discountTotal > 0 && (
          <div className="flex justify-between text-leaf-700 font-medium">
            <span>Savings</span>
            <span>-{formatINR(totals.discountTotal)}</span>
          </div>
        )}
        <div className="flex justify-between text-ink-600">
          <span>Delivery</span>
          <span className="font-medium text-ink-900">
            {totals.deliveryCharge === 0 && totals.subtotal > 0
              ? 'FREE'
              : formatINR(totals.deliveryCharge)}
          </span>
        </div>
        <div className="border-t border-maroon-700/15 pt-2.5 flex justify-between text-lg font-bold text-maroon-700">
          <span>Grand Total</span>
          <span>{formatINR(totals.grandTotal)}</span>
        </div>
      </div>

      {totals.hasUnconfirmedItems && (
        <p className="text-xs text-maroon-900 bg-gold-300/35 rounded-btn p-2.5">
          Custom pickle request items are excluded from the total above and will be confirmed on WhatsApp.
        </p>
      )}
    </div>
  );

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12 pb-24 md:pb-12">
      <Breadcrumbs items={[{ label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />

      <div className="mb-8">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          Complete Your Order
        </h1>

        {customer && (
          <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-4 max-w-xl">
            {[
              { num: 1, title: 'Your Details', done: stepProgress.step1Done },
              { num: 2, title: 'Delivery Address', done: stepProgress.step2Done },
              { num: 3, title: 'Review & Payment', done: false },
            ].map((s) => (
              <div
                key={s.num}
                className={`flex items-center gap-2 rounded-btn px-3 py-2 border text-xs sm:text-sm font-medium ${
                  s.done
                    ? 'bg-leaf-700/10 border-leaf-700/30 text-leaf-700'
                    : 'bg-cream-100/70 border-maroon-700/15 text-maroon-700'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    s.done ? 'bg-leaf-700 text-cream-50' : 'bg-maroon-700 text-cream-50'
                  }`}
                >
                  {s.done ? <Check className="w-3 h-3" /> : s.num}
                </span>
                <span className="truncate">{s.title}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Collapsible Summary */}
      <div className="lg:hidden mb-6 rounded-card bg-cream-100 border border-gold-500/30 overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileSummaryOpen((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold text-maroon-700"
        >
          <span>Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)</span>
          <span className="flex items-center gap-2">
            <strong>{formatINR(totals.grandTotal)}</strong>
            {mobileSummaryOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>
        {mobileSummaryOpen && <div className="px-4 pb-4">{SummaryContent}</div>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          {authLoading ? (
            <div className="h-64 rounded-card skeleton-shimmer" />
          ) : !customer ? (
            <OtpLoginCard
              title="Step 1: Sign In with Email OTP to Continue"
              subtitle="Enter your full name, 10-digit mobile number, and email address for a 6-digit verification code. Your session stays active for 24 hours."
              onSuccess={() => showToast('Account verified! Complete your delivery details below.', 'success')}
            />
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {/* Verified Email Pill */}
              <div className="rounded-card bg-leaf-700/10 border border-leaf-700/30 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-leaf-700 shrink-0" />
                  <span>
                    Verified Email: <strong className="text-ink-900">{customer.email}</strong>
                  </span>
                </div>
                <span className="text-xs text-leaf-700 font-semibold">OTP Verified Session</span>
              </div>

              {serverErrorBanner && (
                <div
                  role="alert"
                  className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-4 text-sm text-nonveg-600 font-medium"
                >
                  {serverErrorBanner}
                </div>
              )}

              {/* Step 1: Customer Details */}
              <section className="rounded-card bg-cream-100/50 border border-maroon-700/12 p-5 sm:p-7 space-y-4">
                <h2 className="font-heading text-xl font-bold text-maroon-700">
                  1. Customer Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      {...register('fullName')}
                      placeholder="Enter your full name"
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.fullName && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.fullName.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">
                      10-Digit Mobile Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      {...register('mobile')}
                      placeholder="e.g. 9876543210"
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.mobile && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.mobile.message}</p>
                    )}
                  </div>
                </div>
              </section>

              {/* Step 2: Delivery Address */}
              <section className="rounded-card bg-cream-100/50 border border-maroon-700/12 p-5 sm:p-7 space-y-4">
                <h2 className="font-heading text-xl font-bold text-maroon-700">
                  2. Delivery Address
                </h2>
                <div>
                  <label className="block text-sm font-medium text-ink-900 mb-1">
                    Complete Address (House No., Street, Landmark) *
                  </label>
                  <textarea
                    rows={2}
                    {...register('addressLine')}
                    placeholder="Door no., street name, colony, landmark..."
                    className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                  />
                  {errors.addressLine && (
                    <p className="text-xs text-nonveg-600 mt-1">{errors.addressLine.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">
                      Village / City *
                    </label>
                    <input
                      type="text"
                      {...register('villageOrCity')}
                      placeholder="e.g. Vijayawada / Guntur"
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.villageOrCity && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.villageOrCity.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">District *</label>
                    <input
                      type="text"
                      {...register('district')}
                      placeholder="e.g. Guntur"
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.district && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.district.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">State *</label>
                    <input
                      type="text"
                      {...register('state')}
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.state && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.state.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-ink-900 mb-1">
                      6-Digit PIN Code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      {...register('pinCode')}
                      placeholder="e.g. 522001"
                      className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                    />
                    {errors.pinCode && (
                      <p className="text-xs text-nonveg-600 mt-1">{errors.pinCode.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink-900 mb-1">
                    Delivery Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    {...register('deliveryInstructions')}
                    placeholder="e.g. Call before delivery, preferred time slot"
                    className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                  />
                  {errors.deliveryInstructions && (
                    <p className="text-xs text-nonveg-600 mt-1">
                      {errors.deliveryInstructions.message}
                    </p>
                  )}
                </div>
              </section>

              {/* Step 3: Payment & Confirm */}
              <section className="rounded-card bg-cream-100/50 border border-maroon-700/12 p-5 sm:p-7 space-y-4">
                <h2 className="font-heading text-xl font-bold text-maroon-700">
                  3. Review &amp; Payment Method
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {settings.paymentConfig.codEnabled && (
                    <label className="flex items-start gap-3 p-4 rounded-card border border-maroon-700/20 bg-cream-50 cursor-pointer has-[:checked]:border-maroon-700 has-[:checked]:bg-maroon-700/5">
                      <input
                        type="radio"
                        value="COD"
                        {...register('paymentMethod')}
                        className="mt-1 accent-maroon-700"
                      />
                      <div>
                        <span className="font-semibold text-sm text-ink-900 block">
                          Cash on Delivery (COD)
                        </span>
                        <span className="text-xs text-ink-600">
                          Pay in cash or UPI upon receiving your jars.
                        </span>
                      </div>
                    </label>
                  )}

                  {settings.paymentConfig.upiEnabled && settings.paymentConfig.upiId && (
                    <label className="flex items-start gap-3 p-4 rounded-card border border-maroon-700/20 bg-cream-50 cursor-pointer has-[:checked]:border-maroon-700 has-[:checked]:bg-maroon-700/5">
                      <input
                        type="radio"
                        value="UPI"
                        {...register('paymentMethod')}
                        className="mt-1 accent-maroon-700"
                      />
                      <div>
                        <span className="font-semibold text-sm text-ink-900 block">
                          UPI Payment (Manual Verification)
                        </span>
                        <span className="text-xs text-ink-600">
                          Pay to UPI ID and share reference for verification.
                        </span>
                      </div>
                    </label>
                  )}
                </div>
                {errors.paymentMethod && (
                  <p className="text-xs text-nonveg-600">{errors.paymentMethod.message}</p>
                )}

                {paymentMethod === 'UPI' &&
                  settings.paymentConfig.upiEnabled &&
                  settings.paymentConfig.upiId && (
                    <div className="rounded-btn bg-cream-50 border border-gold-500/40 p-4 space-y-3 text-sm">
                      <div>
                        <span className="text-xs text-ink-600 block">Official Store UPI ID</span>
                        <strong className="text-maroon-700 text-base select-all">
                          {settings.paymentConfig.upiId}
                        </strong>
                        <span className="text-xs text-ink-600 ml-2">
                          ({settings.paymentConfig.upiDisplayName})
                        </span>
                      </div>
                      {settings.paymentConfig.upiInstructions && (
                        <p className="text-xs text-ink-600">
                          {settings.paymentConfig.upiInstructions}
                        </p>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-ink-900 mb-1">
                          UPI Transaction / UTR Reference (Optional — or share on WhatsApp)
                        </label>
                        <input
                          type="text"
                          {...register('upiReference')}
                          placeholder="Enter 12-digit UTR if already paid"
                          className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
                        />
                      </div>
                      <p className="text-[11px] text-maroon-700 font-medium">
                        Payment remains &ldquo;Awaiting Verification&rdquo; until verified by our team.
                      </p>
                    </div>
                  )}

                {belowMinimum && (
                  <p className="text-sm text-nonveg-600 font-medium">
                    Minimum order amount is {formatINR(settings.minimumOrderAmount)}. Please add more items to proceed.
                  </p>
                )}

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    isLoading={submitting}
                    disabled={submitting || belowMinimum}
                  >
                    <Lock className="w-4 h-4" />
                    Confirm &amp; Place Order ({formatINR(totals.grandTotal)})
                  </Button>
                  <p className="mt-2.5 text-xs text-ink-600 text-center flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-leaf-700" />
                    Your order is saved securely first; next you can send it to us on WhatsApp in one tap.
                  </p>
                </div>
              </section>
            </form>
          )}
        </div>

        <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 rounded-card bg-cream-100/80 border border-gold-500/30 p-6 shadow-warm">
          <h2 className="font-heading text-2xl font-bold text-maroon-700 mb-4">Order Summary</h2>
          {SummaryContent}
        </aside>
      </div>
    </div>
  );
};
