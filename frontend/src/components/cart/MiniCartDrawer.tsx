import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight, Sparkles, Image as ImageIcon } from 'lucide-react';
import { Drawer } from '../ui/Drawer';
import { Button } from '../ui/Button';
import { QuantityStepper } from '../ui/QuantityStepper';
import { FoodTypeBadge } from '../ui/VegBadge';
import { useCart } from '../../context/CartContext';
import { formatINR, optimizeImageUrl } from '../../lib/utils';

export const MiniCartDrawer: React.FC = () => {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    totals,
  } = useCart();

  const freeThreshold = totals.freeDeliveryThreshold || 0;
  const remainingForFree = Math.max(0, freeThreshold - totals.subtotal);
  const freeProgress =
    freeThreshold > 0 ? Math.min(100, Math.round((totals.subtotal / freeThreshold) * 100)) : 100;

  return (
    <Drawer
      open={isDrawerOpen}
      onClose={closeDrawer}
      title={`Your Pickle Basket (${items.reduce((s, i) => s + i.quantity, 0)})`}
      footer={
        items.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm text-ink-600">
              <span>Subtotal</span>
              <span className="font-semibold text-ink-900">{formatINR(totals.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-ink-600">
              <span>Delivery</span>
              <span className="font-semibold text-ink-900">
                {totals.deliveryCharge === 0 && totals.subtotal > 0
                  ? 'FREE'
                  : formatINR(totals.deliveryCharge)}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-maroon-700 pt-1 border-t border-maroon-700/15">
              <span>Payable Total</span>
              <span>{formatINR(totals.grandTotal)}</span>
            </div>
            {totals.hasUnconfirmedItems && (
              <p className="text-xs text-maroon-700 bg-gold-300/30 rounded-btn px-3 py-2">
                Custom pickle requests show &ldquo;Requires confirmation&rdquo; and are excluded from the payable total until confirmed.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link to="/cart" onClick={closeDrawer}>
                <Button variant="secondary" fullWidth size="sm">
                  View Cart
                </Button>
              </Link>
              <Link to="/checkout" onClick={closeDrawer}>
                <Button variant="primary" fullWidth size="sm">
                  Checkout <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-cream-100 text-maroon-700 flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="font-heading text-xl text-ink-900">Your basket is empty</h3>
          <p className="text-sm text-ink-600 max-w-xs mx-auto">
            Explore our authentic Andhra Avakai, Gongura, Tomato, and Non-Veg pickles crafted in small batches.
          </p>
          <Link to="/shop" onClick={closeDrawer} className="inline-block">
            <Button variant="primary">Browse Pickles</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {freeThreshold > 0 && totals.subtotal > 0 && (
            <div className="rounded-btn bg-cream-100 border border-gold-500/30 p-3">
              <p className="text-xs font-medium text-ink-900 mb-1.5">
                {remainingForFree === 0
                  ? 'You unlocked FREE delivery on this order!'
                  : `Add ${formatINR(remainingForFree)} more for FREE delivery`}
              </p>
              <div className="h-2 rounded-full bg-cream-50 overflow-hidden">
                <div
                  className="h-full bg-leaf-700 transition-all duration-300"
                  style={{ width: `${freeProgress}%` }}
                />
              </div>
            </div>
          )}

          <ul className="space-y-3">
            {items.map((item) => {
              const extra = item.selectedCustomizations.reduce(
                (s, c) => s + (c.extraCharge || 0),
                0
              );
              const unitFinal = item.unitOfferPrice + extra;
              const lineTotal = unitFinal * item.quantity;

              return (
                <li
                  key={item.cartItemId}
                  className="flex gap-3 p-3 rounded-card bg-cream-100/60 border border-maroon-700/10"
                >
                  {item.isCustomRequest ? (
                    <div className="w-16 h-16 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center shrink-0">
                      <Sparkles className="w-6 h-6" />
                    </div>
                  ) : item.imageUrl ? (
                    <img
                      src={optimizeImageUrl(item.imageUrl, 200)}
                      alt={item.productName}
                      className="w-16 h-16 rounded-btn object-cover shrink-0 bg-cream-100"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-btn bg-cream-100 text-maroon-700/40 flex items-center justify-center shrink-0">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-sm text-ink-900 line-clamp-1">
                        {item.productName}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeItem(item.cartItemId)}
                        aria-label={`Remove ${item.productName}`}
                        className="text-ink-600 hover:text-nonveg-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <FoodTypeBadge foodType={item.foodType} compact />
                      <span className="text-xs font-medium text-maroon-700 bg-cream-50 px-2 py-0.5 rounded-pill border border-maroon-700/15">
                        {item.packSizeLabel}
                      </span>
                    </div>
                    {item.selectedCustomizations.length > 0 && (
                      <p className="text-[11px] text-ink-600 mt-1 line-clamp-2">
                        {item.selectedCustomizations
                          .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                          .join(' • ')}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        onChange={(q) => updateQuantity(item.cartItemId, q)}
                      />
                      <span className="text-sm font-bold text-maroon-700">
                        {item.priceRequiresConfirmation
                          ? 'Requires confirmation'
                          : formatINR(lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Drawer>
  );
};
