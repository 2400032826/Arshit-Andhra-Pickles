import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Copy, MessageCircle, PackageSearch, Info } from 'lucide-react';
import { OrderRecord } from '../types';
import { Button } from '../components/ui/Button';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../lib/utils';

interface ConfirmationPayload {
  order: OrderRecord;
  whatsappUrl: string;
  whatsappMessage: string;
}

export const OrderConfirmationPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const { showToast } = useToast();
  const [payload, setPayload] = useState<ConfirmationPayload | null>(
    (location.state as ConfirmationPayload) || null
  );

  useEffect(() => {
    if (!payload && orderNumber) {
      const saved = sessionStorage.getItem(`order_confirmation_${orderNumber}`);
      if (saved) {
        try {
          setPayload(JSON.parse(saved));
        } catch {
          // ignore
        }
      }
    }
  }, [orderNumber, payload]);

  if (!payload) {
    return (
      <div className="max-w-container mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-maroon-700">
          Order Reference: {orderNumber}
        </h1>
        <p className="text-ink-600 max-w-md mx-auto text-sm">
          For your privacy, full order details are cleared on refresh. Use our Order Tracking page with your Order Number and Mobile Number to view live status.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/track-order">
            <Button variant="primary">Track Order</Button>
          </Link>
          <Link to="/shop">
            <Button variant="secondary">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { order, whatsappUrl, whatsappMessage } = payload;

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      showToast('Order summary copied to clipboard!', 'success');
    } catch {
      showToast('Could not copy automatically.', 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="rounded-card bg-cream-100/75 border-2 border-gold-500/45 p-6 sm:p-10 shadow-warm-lg space-y-7"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-leaf-700 text-cream-50 flex items-center justify-center shadow-warm">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-leaf-700">
            Order Saved Successfully
          </span>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
            Thank You, {order.customer.fullName}!
          </h1>
          <div className="inline-flex items-center gap-2 rounded-pill bg-maroon-700 text-cream-50 px-5 py-2 text-sm sm:text-base font-bold tracking-wide">
            Order Number: {order.orderNumber}
          </div>
        </div>

        {/* WhatsApp Primary CTA + Mandatory Explanatory Note */}
        <div className="rounded-card bg-cream-50 border border-veg-600/30 p-5 space-y-3 text-center">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button
              variant="primary"
              size="lg"
              fullWidth
              className="bg-veg-600 hover:bg-leaf-700 text-cream-50"
            >
              <MessageCircle className="w-5 h-5" />
              Send Order on WhatsApp
            </Button>
          </a>
          <p className="text-xs sm:text-sm text-ink-600 flex items-start justify-center gap-2 text-left sm:text-center">
            <Info className="w-4 h-4 text-maroon-700 shrink-0 mt-0.5" />
            <span>
              WhatsApp will open with your order message prefilled. Please tap{' '}
              <strong>Send</strong> to share it with us.
            </span>
          </p>
          <button
            type="button"
            onClick={copyMessage}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline pt-1"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy order message text
          </button>
        </div>

        {/* Summary */}
        <div className="space-y-4">
          <h2 className="font-heading text-xl font-bold text-maroon-700">Order Summary</h2>
          <div className="divide-y divide-maroon-700/10 rounded-card bg-cream-50 border border-maroon-700/10 px-4">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-3 flex items-start justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FoodTypeBadge foodType={item.foodType} compact />
                    <span className="font-semibold text-ink-900">{item.productName}</span>
                  </div>
                  <p className="text-xs text-ink-600">
                    Pack: {item.packSizeLabel} • Qty: {item.quantity}
                  </p>
                  {item.selectedCustomizations.length > 0 && (
                    <p className="text-xs text-ink-600">
                      {item.selectedCustomizations
                        .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                        .join(' | ')}
                    </p>
                  )}
                </div>
                <span className="font-semibold text-maroon-700 shrink-0">
                  {item.priceRequiresConfirmation
                    ? 'Requires confirmation'
                    : formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-card bg-cream-50 border border-maroon-700/10 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-ink-600">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-ink-600">
              <span>Delivery</span>
              <span>{order.deliveryCharge === 0 ? 'FREE' : formatINR(order.deliveryCharge)}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-maroon-700 pt-1.5 border-t border-maroon-700/10">
              <span>Grand Total ({order.paymentMethod})</span>
              <span>{formatINR(order.grandTotal)}</span>
            </div>
          </div>

          <div className="text-xs text-ink-600 bg-cream-50 rounded-btn p-3.5 border border-maroon-700/10">
            <strong>Delivery To:</strong> {order.customer.fullName},{' '}
            {order.customer.addressLine}, {order.customer.villageOrCity},{' '}
            {order.customer.district}, {order.customer.state} - {order.customer.pinCode} (Mobile:{' '}
            {order.customer.mobile})
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link to="/track-order" className="flex-1">
            <Button variant="secondary" fullWidth>
              <PackageSearch className="w-4 h-4" />
              Track Order Status
            </Button>
          </Link>
          <Link to="/shop" className="flex-1">
            <Button variant="ghost" fullWidth>
              Continue Shopping
            </Button>
          </Link>
        </div>
      </motion.div>
    </div>
  );
};
