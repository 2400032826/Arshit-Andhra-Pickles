import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Trash2, ArrowRight, Sparkles, Sliders, Image as ImageIcon } from 'lucide-react';
import { api } from '../lib/api';
import { CustomizationOption } from '../types';
import { useCart } from '../context/CartContext';
import { useStorefront } from '../context/StorefrontContext';
import { formatINR, optimizeImageUrl } from '../lib/utils';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { QuantityStepper } from '../components/ui/QuantityStepper';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import {
  CustomizationPanel,
  buildSelectedCustomizationsPayload,
} from '../components/ui/CustomizationPanel';
import { CustomPickleModal } from '../components/cart/CustomPickleModal';

export const CartPage: React.FC = () => {
  const {
    items,
    totals,
    updateQuantity,
    updatePackSize,
    updateItemCustomizations,
    removeItem,
    isValidating,
  } = useCart();
  const { settings } = useStorefront();

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editSelections, setEditSelections] = useState<Record<string, string[]>>({});
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const custQuery = useQuery({
    queryKey: ['active-customizations'],
    queryFn: async () => {
      const { data } = await api.get<{ customizations: CustomizationOption[] }>(
        '/customizations/active'
      );
      return data.customizations;
    },
  });

  const allCustomizations = custQuery.data || [];

  const openEditCustomization = (cartItemId: string) => {
    const item = items.find((i) => i.cartItemId === cartItemId);
    if (!item) return;
    const map: Record<string, string[]> = {};
    for (const sc of item.selectedCustomizations) {
      const opt = allCustomizations.find((o) => o._id === sc.optionId);
      if (opt && opt.choices?.length > 0) {
        map[sc.optionId] = sc.selectedValues.map((lbl) => {
          const match = opt.choices.find((c) => c.label === lbl || c.value === lbl);
          return match ? match.value : lbl;
        });
      } else {
        map[sc.optionId] = sc.selectedValues;
      }
    }
    setEditSelections(map);
    setEditingItemId(cartItemId);
  };

  const saveEditCustomization = () => {
    if (!editingItemId) return;
    const payload = buildSelectedCustomizationsPayload(allCustomizations, editSelections);
    updateItemCustomizations(editingItemId, payload);
    setEditingItemId(null);
  };

  const freeThreshold = totals.freeDeliveryThreshold || 0;
  const remaining = Math.max(0, freeThreshold - totals.subtotal);
  const progress =
    freeThreshold > 0 ? Math.min(100, Math.round((totals.subtotal / freeThreshold) * 100)) : 100;

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'Shopping Cart' }]} />

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          Your Pickle Cart
        </h1>
        {settings.customPickleRequestEnabled && (
          <Button variant="secondary" size="sm" onClick={() => setCustomModalOpen(true)}>
            <Sparkles className="w-4 h-4" />
            Add Custom Pickle Request
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Your pickle cart is empty"
          description="Browse our traditional Veg & Non-Veg Andhra pickles and add your favourite jars to get started."
          action={
            <Link to="/shop">
              <Button variant="primary">Explore Pickles</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Items List */}
          <div className="lg:col-span-8 space-y-4">
            {totals.errors.length > 0 && (
              <div className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3.5 text-sm text-nonveg-600">
                {totals.errors.join(' ')}
              </div>
            )}

            {freeThreshold > 0 && totals.subtotal > 0 && (
              <div className="rounded-card bg-cream-100 border border-gold-500/30 p-4">
                <p className="text-sm font-medium text-ink-900 mb-2">
                  {remaining === 0
                    ? 'Wonderful! Your order qualifies for FREE delivery.'
                    : `Add ${formatINR(remaining)} more to unlock FREE delivery (above ${formatINR(freeThreshold)}).`}
                </p>
                <div className="h-2.5 rounded-full bg-cream-50 overflow-hidden">
                  <div
                    className="h-full bg-leaf-700 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {items.map((item) => {
              const extra = item.selectedCustomizations.reduce(
                (s, c) => s + (c.extraCharge || 0),
                0
              );
              const unitFinal = item.unitOfferPrice + extra;
              const lineTotal = unitFinal * item.quantity;

              return (
                <div
                  key={item.cartItemId}
                  className="rounded-card bg-cream-100/60 border border-maroon-700/12 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 shadow-warm-sm"
                >
                  {item.isCustomRequest ? (
                    <div className="w-24 h-24 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center shrink-0">
                      <Sparkles className="w-8 h-8" />
                    </div>
                  ) : item.imageUrl ? (
                    <Link to={`/product/${item.productSlug}`} className="shrink-0">
                      <img
                        src={optimizeImageUrl(item.imageUrl, 300)}
                        alt={item.productName}
                        className="w-24 h-24 rounded-btn object-cover bg-cream-100"
                      />
                    </Link>
                  ) : (
                    <Link
                      to={`/product/${item.productSlug}`}
                      className="w-24 h-24 rounded-btn bg-cream-100 text-maroon-700/40 flex items-center justify-center shrink-0"
                    >
                      <ImageIcon className="w-8 h-8" />
                    </Link>
                  )}

                  <div className="flex-1 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <FoodTypeBadge foodType={item.foodType} />
                          {item.isCustomRequest && (
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-pill bg-gold-500/25 text-maroon-900">
                              Custom Recipe Request
                            </span>
                          )}
                        </div>
                        <h3 className="font-heading text-lg font-semibold text-ink-900">
                          {item.productName}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.cartItemId)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-2 rounded-btn text-ink-600 hover:bg-nonveg-600/10 hover:text-nonveg-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Editable Pack Size */}
                    {!item.isCustomRequest && item.availablePackSizes && item.availablePackSizes.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-ink-600">Pack:</span>
                        {item.availablePackSizes.map((pk) => (
                          <button
                            key={pk.label}
                            type="button"
                            onClick={() => updatePackSize(item.cartItemId, pk)}
                            className={`px-2.5 py-1 rounded-pill text-xs font-medium border ${
                              pk.label === item.packSizeLabel
                                ? 'bg-maroon-700 text-cream-50 border-maroon-700'
                                : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:bg-cream-100'
                            }`}
                          >
                            {pk.label} ({formatINR(pk.offerPrice)})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-600">
                        Weight / Quantity: <strong>{item.packSizeLabel}</strong>
                      </p>
                    )}

                    {/* Customizations summary & edit */}
                    {item.isCustomRequest && item.customRequestDetails ? (
                      <div className="text-xs text-ink-600 bg-cream-50 rounded-btn p-2.5 border border-maroon-700/10 space-y-1">
                        <p>
                          <strong>Ingredients:</strong> {item.customRequestDetails.preferredIngredients}
                        </p>
                        <p>
                          <strong>Spice:</strong> {item.customRequestDetails.spiceLevel}
                          {item.customRequestDetails.instructions &&
                            ` • Notes: ${item.customRequestDetails.instructions}`}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {item.selectedCustomizations.length > 0 && (
                          <p className="text-xs text-ink-600">
                            {item.selectedCustomizations
                              .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                              .join(' • ')}
                          </p>
                        )}
                        {allCustomizations.length > 0 && (
                          <button
                            type="button"
                            onClick={() => openEditCustomization(item.cartItemId)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-700 hover:underline"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            Edit Customizations
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        onChange={(q) => updateQuantity(item.cartItemId, q)}
                      />

                      <div className="text-right">
                        {item.priceRequiresConfirmation ? (
                          <span className="inline-block rounded-pill bg-gold-500/25 text-maroon-900 px-3 py-1 text-xs font-bold">
                            Price: Requires confirmation
                          </span>
                        ) : (
                          <div>
                            <span className="text-lg font-bold text-maroon-700">
                              {formatINR(lineTotal)}
                            </span>
                            {extra > 0 && (
                              <span className="block text-[11px] text-ink-600">
                                Incl. +{formatINR(extra)} customization/jar
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-card bg-cream-100/80 border border-gold-500/30 p-6 shadow-warm space-y-4">
            <h2 className="font-heading text-2xl font-bold text-maroon-700">Order Summary</h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal {isValidating ? '(updating...)' : ''}</span>
                <span className="font-semibold text-ink-900">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex justify-between text-leaf-700 font-medium">
                  <span>Product Savings</span>
                  <span>-{formatINR(totals.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-600">
                <span>Delivery Charge</span>
                <span className="font-semibold text-ink-900">
                  {totals.deliveryCharge === 0 && totals.subtotal > 0
                    ? 'FREE'
                    : formatINR(totals.deliveryCharge)}
                </span>
              </div>
              <div className="border-t border-maroon-700/15 pt-3 flex justify-between text-lg font-bold text-maroon-700">
                <span>Grand Total</span>
                <span>{formatINR(totals.grandTotal)}</span>
              </div>
            </div>

            {totals.hasUnconfirmedItems && (
              <p className="text-xs text-maroon-900 bg-gold-300/40 rounded-btn p-3 leading-relaxed">
                Note: Your cart includes a Custom Pickle Request marked &ldquo;Requires confirmation&rdquo;. It is excluded from the Grand Total above until confirmed on WhatsApp.
              </p>
            )}

            <Link to="/checkout" className="block pt-1">
              <Button variant="primary" size="lg" fullWidth>
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link to="/shop" className="block">
              <Button variant="ghost" size="sm" fullWidth>
                Continue Shopping
              </Button>
            </Link>
          </aside>
        </div>
      )}

      {/* Edit Customization Modal */}
      <Modal
        open={Boolean(editingItemId)}
        onClose={() => setEditingItemId(null)}
        title="Update Pickle Customizations"
      >
        <div className="space-y-5">
          <CustomizationPanel
            options={allCustomizations}
            selections={editSelections}
            onChange={(optId, vals) =>
              setEditSelections((prev) => ({ ...prev, [optId]: vals }))
            }
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditingItemId(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={saveEditCustomization}>
              Save Customizations
            </Button>
          </div>
        </div>
      </Modal>

      <CustomPickleModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
      />
    </div>
  );
};
