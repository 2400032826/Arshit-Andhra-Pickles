import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShoppingBag, Star, ZoomIn, CheckCircle2, Image as ImageIcon, Truck, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Category, CustomizationOption, Product } from '../types';
import { useCart } from '../context/CartContext';
import { useStorefront } from '../context/StorefrontContext';
import { useToast } from '../context/ToastContext';
import { formatINR, optimizeImageUrl } from '../lib/utils';
import { ProgressiveImage } from '../components/ui/ProgressiveImage';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { SpiceLevelSelector } from '../components/ui/SpiceLevelSelector';
import { PackSizeSelector } from '../components/ui/PackSizeSelector';
import { PriceBlock } from '../components/ui/PriceBlock';
import { QuantityStepper } from '../components/ui/QuantityStepper';
import {
  CustomizationPanel,
  buildSelectedCustomizationsPayload,
} from '../components/ui/CustomizationPanel';
import { Button } from '../components/ui/Button';
import { Accordion } from '../components/ui/Accordion';
import { ProductCard } from '../components/ui/ProductCard';
import { Modal } from '../components/ui/Modal';
import { ErrorState } from '../components/ui/ErrorState';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { addItem, openDrawer } = useCart();
  const { settings } = useStorefront();
  const { showToast } = useToast();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedPackLabel, setSelectedPackLabel] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selections, setSelections] = useState<Record<string, string[]>>({});

  const detailQuery = useQuery({
    queryKey: ['product-detail', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const { data } = await api.get<{
        product: Product;
        customizations: CustomizationOption[];
        relatedProducts: Product[];
      }>(`/products/${slug}`);
      return data;
    },
  });

  const product = detailQuery.data?.product;
  const customizations = detailQuery.data?.customizations || [];
  const relatedProducts = detailQuery.data?.relatedProducts || [];

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setQuantity(1);
    const activePacks = (product.packSizes || []).filter((p) => p.active !== false);
    if (activePacks.length > 0) {
      setSelectedPackLabel(activePacks[0].label);
    }
    const defaults: Record<string, string[]> = {};
    for (const opt of customizations) {
      if (opt.required && opt.choices?.length > 0) {
        const firstActive = opt.choices.find((c) => c.active !== false);
        if (firstActive) defaults[opt._id] = [firstActive.value];
      }
    }
    setSelections(defaults);
  }, [product?._id]);

  // Inject JSON-LD Product Schema for SEO
  useEffect(() => {
    if (!product) return;
    const activePacks = (product.packSizes || []).filter((p) => p.active !== false);
    const lowPrice = activePacks.length ? Math.min(...activePacks.map((p) => p.offerPrice)) : 0;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'product-jsonld';
    script.text = JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      description: product.shortDescription,
      image: product.images?.[0]?.url || '',
      brand: { '@type': 'Brand', name: 'Sri Arshith Andhra Pickles' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: lowPrice,
        availability:
          product.trackStock && product.stockQuantity <= 0
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      },
    });
    const old = document.getElementById('product-jsonld');
    if (old) old.remove();
    document.head.appendChild(script);
    return () => {
      document.getElementById('product-jsonld')?.remove();
    };
  }, [product]);

  const activePacks = useMemo(
    () => (product?.packSizes || []).filter((p) => p.active !== false),
    [product]
  );

  const selectedPack =
    activePacks.find((p) => p.label === selectedPackLabel) || activePacks[0];

  const selectedCustPayload = useMemo(
    () => buildSelectedCustomizationsPayload(customizations, selections),
    [customizations, selections]
  );

  const extraChargePerUnit = selectedCustPayload.reduce((s, c) => s + c.extraCharge, 0);
  const finalUnitPrice = (selectedPack?.offerPrice || 0) + extraChargePerUnit;
  const finalLinePrice = finalUnitPrice * quantity;

  const outOfStock = Boolean(product?.trackStock && (product?.stockQuantity || 0) <= 0);

  const handleAddToCart = () => {
    if (!product || !selectedPack || outOfStock) return;
    // Validate required customizations
    for (const opt of customizations) {
      if (opt.required && (!selections[opt._id] || selections[opt._id].length === 0)) {
        showToast(`Please select "${opt.label}" before adding to cart.`, 'error');
        return;
      }
    }

    addItem({
      isCustomRequest: false,
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      foodType: product.foodType,
      imageUrl: product.images?.[0]?.url,
      packSizeLabel: selectedPack.label,
      availablePackSizes: activePacks,
      quantity,
      unitOriginalPrice: selectedPack.originalPrice,
      unitOfferPrice: selectedPack.offerPrice,
      selectedCustomizations: selectedCustPayload,
      priceRequiresConfirmation: false,
    });
    showToast(`${product.name} (${selectedPack.label}) added to cart`, 'success', {
      label: 'View Cart',
      onClick: openDrawer,
    });
  };

  if (detailQuery.isLoading) {
    return (
      <div className="max-w-container mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="aspect-[4/3] rounded-card skeleton-shimmer" />
          <div className="space-y-4">
            <div className="h-10 w-3/4 rounded skeleton-shimmer" />
            <div className="h-6 w-1/2 rounded skeleton-shimmer" />
            <div className="h-24 w-full rounded skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !product) {
    return (
      <div className="max-w-container mx-auto px-4 sm:px-6 py-16">
        <ErrorState
          title="Pickle not found"
          message={getErrorMessage(detailQuery.error, 'This pickle could not be found.')}
          onRetry={() => detailQuery.refetch()}
        />
      </div>
    );
  }

  const categoryObj = typeof product.category === 'object' ? (product.category as Category) : null;
  const images = product.images || [];
  const currentImg = images[selectedImageIdx] || images[0];

  const accordionItems = [
    {
      id: 'description',
      title: 'About This Pickle',
      defaultOpen: true,
      content: <p>{product.description}</p>,
    },
    ...(product.ingredients?.length > 0
      ? [
          {
            id: 'ingredients',
            title: 'Ingredients',
            defaultOpen: true,
            content: (
              <div className="flex flex-wrap gap-2">
                {product.ingredients.map((ing, i) => (
                  <span
                    key={i}
                    className="rounded-pill bg-cream-100 border border-maroon-700/15 px-3 py-1 text-xs font-medium text-ink-900"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            ),
          },
        ]
      : []),
    ...(product.storageTips
      ? [
          {
            id: 'storage',
            title: 'Storage & Care Tips',
            content: <p>{product.storageTips}</p>,
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12 pb-28 md:pb-16">
      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/shop' },
          ...(categoryObj
            ? [{ label: categoryObj.name, to: `/category/${categoryObj.slug}` }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Gallery (swipeable on mobile) */}
        <div className="lg:col-span-6 space-y-4">
          <div
            onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              if (touchStartX === null || images.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX;
              const diff = touchStartX - endX;
              if (diff > 40) {
                setSelectedImageIdx((i) => (i + 1) % images.length);
              } else if (diff < -40) {
                setSelectedImageIdx((i) => (i - 1 + images.length) % images.length);
              }
              setTouchStartX(null);
            }}
            className="relative aspect-[4/3] rounded-card overflow-hidden bg-cream-100 border border-maroon-700/10 shadow-warm group select-none"
          >
            {currentImg?.url ? (
              <>
                <ProgressiveImage
                  src={currentImg.url}
                  alt={currentImg.alt || product.name}
                  width={1000}
                  height={750}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  className="w-full h-full object-cover"
                />
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedImageIdx((i) => (i - 1 + images.length) % images.length)
                      }
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-cream-50/90 text-maroon-700 shadow-warm hover:bg-cream-50"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedImageIdx((i) => (i + 1) % images.length)}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-cream-50/90 text-maroon-700 shadow-warm hover:bg-cream-50"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom image"
                  className="absolute bottom-3 right-3.5 p-2.5 rounded-full bg-cream-50/90 text-maroon-700 shadow-warm hover:bg-cream-50"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-maroon-700/40">
                <ImageIcon className="w-12 h-12 mb-2" />
                <span className="text-sm font-medium">Product photo coming soon</span>
              </div>
            )}
            <div className="absolute top-3.5 left-3.5">
              <FoodTypeBadge foodType={product.foodType} />
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-btn overflow-hidden border-2 shrink-0 transition-all ${
                    idx === selectedImageIdx
                      ? 'border-maroon-700 shadow-warm-sm'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={optimizeImageUrl(img.url, 240)}
                    alt={img.alt || `${product.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Sticky Purchase Panel */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-5 rounded-card bg-cream-100/50 border border-gold-500/25 p-5 sm:p-7 shadow-warm">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <FoodTypeBadge foodType={product.foodType} />
              <SpiceLevelSelector value={product.spiceLevel} readOnly />
              {product.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-700 bg-gold-300/30 px-2.5 py-1 rounded-pill">
                  <Star className="w-3.5 h-3.5 fill-gold-500 text-gold-500" />
                  {product.averageRating.toFixed(1)} ({product.reviewCount})
                </span>
              )}
            </div>

            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-ink-900">
              {product.name}
            </h1>
            <p className="text-sm sm:text-base text-ink-600">{product.shortDescription}</p>
          </div>

          {selectedPack && (
            <PriceBlock
              originalPrice={selectedPack.originalPrice}
              offerPrice={selectedPack.offerPrice}
              extraCharge={extraChargePerUnit}
              size="lg"
            />
          )}

          {/* Pack Sizes */}
          {activePacks.length > 0 && (
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-ink-900">
                Select Pack Size
              </label>
              <PackSizeSelector
                packSizes={activePacks}
                selectedLabel={selectedPack?.label || ''}
                onSelect={(pk) => setSelectedPackLabel(pk.label)}
              />
            </div>
          )}

          {/* Admin-Configured Customizations */}
          <CustomizationPanel
            options={customizations}
            selections={selections}
            onChange={(optId, vals) =>
              setSelections((prev) => ({ ...prev, [optId]: vals }))
            }
          />

          {/* Quantity & Live Final Price */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-xs font-semibold uppercase tracking-wide text-ink-600">
                Quantity
              </span>
              <QuantityStepper value={quantity} onChange={setQuantity} />
            </div>

            <div className="text-right">
              <span className="block text-xs text-ink-600">
                Final Price {extraChargePerUnit > 0 ? '(incl. customizations)' : ''}
              </span>
              <span className="text-2xl font-bold text-maroon-700">
                {formatINR(finalLinePrice)}
              </span>
            </div>
          </div>

          {product.trackStock && (
            <p className="text-xs font-medium text-leaf-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {product.stockQuantity > 0
                ? `${product.stockQuantity} jar(s) currently available`
                : 'Currently out of stock'}
            </p>
          )}

          <Button
            variant="primary"
            size="lg"
            fullWidth
            disabled={outOfStock || !selectedPack}
            onClick={handleAddToCart}
          >
            <ShoppingBag className="w-5 h-5" />
            {outOfStock
              ? 'Out of Stock'
              : `Add to Cart — ${formatINR(finalLinePrice)}`}
          </Button>

          {/* Delivery Information */}
          <div className="rounded-btn bg-cream-50 border border-gold-500/30 p-3.5 flex items-start gap-3 text-xs text-ink-900">
            <Truck className="w-4 h-4 text-maroon-700 shrink-0 mt-0.5" />
            <div>
              {settings.freeDeliveryThreshold > 0 ? (
                <p>
                  <strong>Free delivery</strong> on orders above{' '}
                  <strong>{formatINR(settings.freeDeliveryThreshold)}</strong>
                  {settings.deliveryCharge > 0 &&
                    ` (otherwise ${formatINR(settings.deliveryCharge)} flat delivery)`}
                  .
                </p>
              ) : (
                <p>
                  Delivery charge:{' '}
                  <strong>
                    {settings.deliveryCharge === 0
                      ? 'FREE'
                      : formatINR(settings.deliveryCharge)}
                  </strong>
                  .
                </p>
              )}
              <p className="text-ink-600 mt-0.5">
                Freshly packed to order • Quick WhatsApp order confirmation
              </p>
            </div>
          </div>

          <Accordion items={accordionItems} />
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-gold-500/20">
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700 mb-7">
            You May Also Enjoy
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel._id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Add to Cart Bar */}
      <div className="md:hidden fixed bottom-16 inset-x-0 z-30 bg-cream-50/95 backdrop-blur-md border-t border-gold-500/30 px-4 py-2.5 flex items-center justify-between gap-3 shadow-warm-lg">
        <div>
          <span className="block text-[11px] text-ink-600">
            {selectedPack?.label} × {quantity}
          </span>
          <span className="text-lg font-bold text-maroon-700">
            {formatINR(finalLinePrice)}
          </span>
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={outOfStock || !selectedPack}
          onClick={handleAddToCart}
          className="px-6"
        >
          <ShoppingBag className="w-4 h-4" />
          Add to Cart
        </Button>
      </div>

      <Modal open={zoomOpen && Boolean(currentImg?.url)} onClose={() => setZoomOpen(false)} title={product.name} maxWidthClass="max-w-3xl">
        {currentImg?.url && (
          <img
            src={optimizeImageUrl(currentImg.url, 1400)}
            alt={currentImg.alt || product.name}
            className="w-full h-auto rounded-btn object-contain max-h-[75vh]"
          />
        )}
      </Modal>
    </div>
  );
};
