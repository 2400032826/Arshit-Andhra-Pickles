import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, MessageCircle, Printer, Save } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { OrderRecord, OrderStatus } from '../types';
import { formatDateIST, formatINR } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';
import { getStatusBadgeClass } from './AdminOrdersPage';

const STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Dispatch',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const AdminOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [newStatus, setNewStatus] = useState<OrderStatus>('Pending');
  const [statusNote, setStatusNote] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<OrderRecord['paymentStatus']>('Pending');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [quoteProductTotal, setQuoteProductTotal] = useState('');
  const [quoteDeliveryCharge, setQuoteDeliveryCharge] = useState('0');
  const [quoteNote, setQuoteNote] = useState('');
  const [confirmingQuote, setConfirmingQuote] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['admin-order-detail', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data } = await api.get<{
        order: OrderRecord;
        whatsappLinks: { chatUrl: string; statusUpdateUrl: string };
      }>(`/admin/orders/${id}`);
      return data;
    },
  });

  useEffect(() => {
    if (detailQuery.data?.order) {
      setNewStatus(detailQuery.data.order.status);
      setExpectedDeliveryDate(
        detailQuery.data.order.expectedDeliveryDate
          ? new Date(detailQuery.data.order.expectedDeliveryDate).toISOString().slice(0, 10)
          : ''
      );
      setInternalNotes(detailQuery.data.order.internalNotes || '');
      setPaymentStatus(detailQuery.data.order.paymentStatus);
    }
  }, [detailQuery.data?.order]);

  if (detailQuery.isLoading) {
    return <div className="h-96 rounded-card skeleton-shimmer" />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(detailQuery.error, 'Order not found.')}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { order, whatsappLinks } = detailQuery.data;

  const updateStatus = async () => {
    setSavingStatus(true);
    try {
      await api.patch(`/admin/orders/${order._id}/status`, {
        status: newStatus,
        note: statusNote.trim() || undefined,
        expectedDeliveryDate: expectedDeliveryDate
          ? new Date(expectedDeliveryDate).toISOString()
          : null,
      });
      setStatusNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-order-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      showToast(`Order status updated to ${newStatus}`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingStatus(false);
    }
  };

  const saveNotesAndPayment = async () => {
    setSavingNotes(true);
    try {
      await Promise.all([
        api.patch(`/admin/orders/${order._id}/notes`, { internalNotes }),
        api.patch(`/admin/orders/${order._id}/payment`, { paymentStatus }),
      ]);
      await queryClient.invalidateQueries({ queryKey: ['admin-order-detail', id] });
      showToast('Internal notes and payment status saved', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const copyOrderDetails = async () => {
    const text = `Order: ${order.orderNumber}
Customer: ${order.customer.fullName} (${order.customer.mobile})
Email: ${order.customer.email || '—'}
Address: ${order.customer.addressLine}, ${order.customer.villageOrCity}, ${order.customer.district}, ${order.customer.state} - ${order.customer.pinCode}
Items:
${order.items
  .map(
    (i, idx) =>
      `${idx + 1}. ${i.productName} (${i.packSizeLabel}) x ${i.quantity} = ${
        i.priceRequiresConfirmation ? 'Requires confirmation' : formatINR(i.lineTotal)
      }`
  )
  .join('\n')}
Total: ${formatINR(order.grandTotal)} (${order.paymentMethod})`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Order details copied', 'success');
    } catch {
      showToast('Unable to copy', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
              {order.orderNumber}
            </h1>
            <span
              className={`rounded-pill border px-3 py-1 text-xs font-semibold ${getStatusBadgeClass(
                order.status
              )}`}
            >
              {order.status}
            </span>
          </div>
          <p className="text-xs text-ink-600">Placed {formatDateIST(order.createdAt)}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={whatsappLinks.chatUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary" size="sm">
              <MessageCircle className="w-4 h-4 text-veg-600" />
              Open Customer WhatsApp Chat
            </Button>
          </a>
          <a href={whatsappLinks.statusUpdateUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="primary" size="sm" className="bg-veg-600 hover:bg-leaf-700">
              <MessageCircle className="w-4 h-4" />
              Send Order Update on WhatsApp
            </Button>
          </a>
          <Button variant="ghost" size="sm" onClick={copyOrderDetails}>
            <Copy className="w-4 h-4" />
            Copy Details
          </Button>
          <Button variant="gold" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            Print Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-card bg-white border border-maroon-700/15 p-6 sm:p-8 shadow-warm-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-maroon-700/15 pb-5">
            <div className="flex items-center gap-3">
              <img
                src="/images/brand-logo.jpg"
                alt="Sri Arshith Andhra Pickles"
                className="h-14 w-auto object-contain rounded"
              />
              <div>
                <h2 className="font-heading text-xl font-bold text-maroon-700">
                  Sri Arshith Andhra Pickles
                </h2>
                <p className="text-xs text-ink-600 italic">Traditional Taste... Forever</p>
              </div>
            </div>
            <div className="text-left sm:text-right text-xs space-y-0.5">
              <p className="font-bold text-sm text-maroon-700">ORDER INVOICE</p>
              <p>
                Order #: <strong>{order.orderNumber}</strong>
              </p>
              <p>Date: {formatDateIST(order.createdAt)}</p>
              <p>
                Payment: {order.paymentMethod} ({order.paymentStatus})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-cream-50 rounded-btn p-4 border border-maroon-700/10">
            <div>
              <span className="text-xs font-bold uppercase text-ink-600 block mb-1">
                Customer
              </span>
              <p className="font-semibold text-ink-900">{order.customer.fullName}</p>
              <p className="text-ink-600">Mobile: {order.customer.mobile}</p>
              {order.customer.email && (
                <p className="text-ink-600">Verified Email: {order.customer.email}</p>
              )}
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-ink-600 block mb-1">
                Delivery Address
              </span>
              <p className="text-ink-900">
                {order.customer.addressLine}, {order.customer.villageOrCity},{' '}
                {order.customer.district}, {order.customer.state} - {order.customer.pinCode}
              </p>
              {order.customer.deliveryInstructions && (
                <p className="text-xs text-maroon-700 mt-1">
                  Note: {order.customer.deliveryInstructions}
                </p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-maroon-700/15 text-xs text-ink-600 uppercase">
                  <th className="py-2.5 pr-3">Item &amp; Customizations</th>
                  <th className="py-2.5 px-3">Pack</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 pl-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2">
                        <FoodTypeBadge foodType={item.foodType} compact />
                        <span className="font-semibold text-ink-900">{item.productName}</span>
                      </div>
                      {item.selectedCustomizations.length > 0 && (
                        <p className="text-xs text-ink-600 mt-1">
                          {item.selectedCustomizations
                            .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                            .join(' | ')}
                        </p>
                      )}
                      {item.isCustomRequest && item.customRequestDetails && (
                        <p className="text-xs text-maroon-700 mt-1">
                          Custom Request — Spice: {item.customRequestDetails.spiceLevel}, Ingredients:{' '}
                          {item.customRequestDetails.preferredIngredients}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{item.packSizeLabel}</td>
                    <td className="py-3 px-3 text-center">{item.quantity}</td>
                    <td className="py-3 pl-3 text-right font-semibold whitespace-nowrap">
                      {item.priceRequiresConfirmation
                        ? 'Requires confirmation'
                        : formatINR(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-maroon-700/15 pt-4 max-w-xs ml-auto space-y-1.5 text-sm">
            <div className="flex justify-between text-ink-600">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            {order.discountTotal > 0 && (
              <div className="flex justify-between text-leaf-700">
                <span>Product Discounts</span>
                <span>-{formatINR(order.discountTotal)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-600">
              <span>Delivery Charge</span>
              <span>{order.deliveryCharge === 0 ? 'FREE' : formatINR(order.deliveryCharge)}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-maroon-700 pt-2 border-t border-maroon-700/15">
              <span>Grand Total</span>
              <span>{formatINR(order.grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="no-print lg:col-span-4 space-y-6">
          {(order.hasUnconfirmedItems || String(order.status) === 'Awaiting Price Confirmation') && (
            <div className="rounded-card bg-gold-500/10 border border-gold-500/40 p-5 shadow-warm-sm space-y-3">
              <h3 className="font-heading text-base font-bold text-maroon-800">
                Custom Orders / Price Confirmation
              </h3>
              <p className="text-xs text-ink-700">
                Enter the final product total and delivery charges to confirm this quotation.
              </p>
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">
                  Product Total (₹) *
                </label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={quoteProductTotal}
                  onChange={(e) => setQuoteProductTotal(e.target.value)}
                  placeholder="e.g. 1200"
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">
                  Delivery Charges (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={quoteDeliveryCharge}
                  onChange={(e) => setQuoteDeliveryCharge(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-700 mb-1">
                  Optional Admin Notes
                </label>
                <input
                  type="text"
                  value={quoteNote}
                  onChange={(e) => setQuoteNote(e.target.value)}
                  placeholder="e.g. 2kg x 5 jars custom quote"
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="rounded-btn bg-white border border-maroon-700/15 px-3 py-2 text-xs flex items-center justify-between">
                <span className="font-semibold text-ink-700">Final Order Total:</span>
                <span className="font-bold text-maroon-800 text-sm">
                  {formatINR((Number(quoteProductTotal) || 0) + (Number(quoteDeliveryCharge) || 0))}
                </span>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="w-full"
                isLoading={confirmingQuote}
                onClick={async () => {
                  const pt = Number(quoteProductTotal);
                  const dc = Number(quoteDeliveryCharge) || 0;
                  if (!Number.isFinite(pt) || pt <= 0) {
                    showToast('Product total must be greater than zero.', 'error');
                    return;
                  }
                  if (dc < 0) {
                    showToast('Delivery charges cannot be negative.', 'error');
                    return;
                  }
                  setConfirmingQuote(true);
                  try {
                    await api.post(`/admin/orders/${order._id}/confirm-price`, {
                      productTotal: pt,
                      deliveryCharge: dc,
                      pricingNote: quoteNote.trim(),
                    });
                    await queryClient.invalidateQueries({ queryKey: ['admin-order', order._id] });
                    await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
                    showToast('Quotation confirmed and customer notified.', 'success');
                  } catch (err) {
                    showToast(getErrorMessage(err), 'error');
                  } finally {
                    setConfirmingQuote(false);
                  }
                }}
              >
                Confirm Price &amp; Notify Customer
              </Button>
            </div>
          )}

          {order.status === 'Cancelled' && (order.cancellationReason || order.cancellationComment) && (
            <div className="rounded-card bg-nonveg-600/5 border border-nonveg-600/25 p-4 space-y-1.5">
              <h3 className="font-heading text-sm font-bold text-nonveg-600">
                Customer Cancellation Details
              </h3>
              {order.cancellationReason && (
                <p className="text-sm text-ink-900">
                  <span className="font-semibold">Reason:</span> {order.cancellationReason}
                </p>
              )}
              {order.cancellationComment && (
                <p className="text-xs text-ink-700">
                  <span className="font-semibold">Comments:</span> {order.cancellationComment}
                </p>
              )}
              {order.cancelledAt && (
                <p className="text-xs text-ink-600">
                  Cancelled on {new Date(order.cancelledAt).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          )}

          <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-4">
            <h3 className="font-heading text-lg font-bold text-maroon-700">
              Update Order Status
            </h3>
            <div>
              <label className="block text-xs font-medium text-ink-600 mb-1">Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-600 mb-1">
                Status Note (visible in tracking timeline)
              </label>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Packed & handed over to courier"
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-600 mb-1">
                Expected Delivery Date (optional)
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
              />
            </div>
            <Button
              variant="primary"
              fullWidth
              size="sm"
              isLoading={savingStatus}
              onClick={updateStatus}
            >
              Update Status
            </Button>
          </div>

          <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-4">
            <h3 className="font-heading text-lg font-bold text-maroon-700">
              Payment &amp; Internal Notes
            </h3>
            {order.upiReference && (
              <p className="text-xs bg-cream-100 rounded-btn p-2.5">
                Customer UPI Reference: <strong>{order.upiReference}</strong>
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-600 mb-1">
                Payment Verification Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) =>
                  setPaymentStatus(e.target.value as OrderRecord['paymentStatus'])
                }
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
              >
                <option value="Pending">Pending</option>
                <option value="Awaiting Verification">Awaiting Verification</option>
                <option value="Verified">Verified</option>
                <option value="Not Applicable">Not Applicable</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-600 mb-1">
                Internal Kitchen / Admin Notes
              </label>
              <textarea
                rows={4}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Private notes (not shown to customer)..."
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
              />
            </div>
            <Button
              variant="secondary"
              fullWidth
              size="sm"
              isLoading={savingNotes}
              onClick={saveNotesAndPayment}
            >
              <Save className="w-4 h-4" />
              Save Notes &amp; Payment
            </Button>
          </div>

          <div className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-3">
            <h3 className="font-heading text-base font-bold text-maroon-700">Status History</h3>
            <ul className="space-y-2.5 text-xs">
              {[...order.statusHistory].reverse().map((h, i) => (
                <li key={i} className="border-l-2 border-gold-500 pl-3">
                  <p className="font-bold text-ink-900">{h.status}</p>
                  {h.note && <p className="text-ink-600">{h.note}</p>}
                  <p className="text-ink-600/80 mt-0.5">
                    {formatDateIST(h.timestamp)} {h.updatedBy ? `• ${h.updatedBy}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
