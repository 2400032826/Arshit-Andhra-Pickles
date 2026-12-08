import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShoppingBag, Eye, Image as ImageIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { CustomizationOption, Product } from '../../types';
import { calcDiscountPercent, formatINR } from '../../lib/utils';
import { FoodTypeBadge } from './VegBadge';
import { Button } from './Button';
import { ProgressiveImage } from './ProgressiveImage';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const activePacks = (product.packSizes || []).filter((p) => p.active !== false);
  const [selectedPackIdx, setSelectedPackIdx] = useState(0);
  const { addItem, openDrawer } = useCart();
  const { showToast } = useToast();

  const currentPack = activePacks[selectedPackIdx] || activePacks[0];
  const discountPct = currentPack
    ? calcDiscountPercent(currentPack.originalPrice, currentPack.offerPrice)
    : 0;

  const mainImage = product.images?.[0];
  const outOfStock = product.trackStock && product.stockQuantity <= 0;

  const prefetchDetail = () => {
    void queryClient.prefetchQuery({
      queryKey: ['product-detail', product.slug],
      queryFn: async () => {
        const { data } = await api.get(`/products/${product.slug}`);
        return data;
      },
      staleTime: 60 * 1000,
    });
  };

  const { data: customizations = [] } = useQuery({
    queryKey: ['customizations-active'],
    queryFn: async () => {
      const { data } = await api.get<{ customizations: CustomizationOption[] }>(
        '/customizations/active'
      );
      return data.customizations || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const handleQuickAdd = () => {
    if (!currentPack || outOfStock) return;
    const requiredOptions = customizations.filter((opt) => opt.enabled && opt.required);
    if (requiredOptions.length > 0) {
      const labels = requiredOptions.map((o) => o.label).join(', ');
      showToast(`Please select ${labels} for ${product.name}`, 'info');
      navigate(`/product/${product.slug}`);
      return;
    }
    addItem({
      isCustomRequest: false,
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      foodType: product.foodType,
      imageUrl: mainImage?.url,
      packSizeLabel: currentPack.label,
      availablePackSizes: activePacks,
      quantity: 1,
      unitOriginalPrice: currentPack.originalPrice,
      unitOfferPrice: currentPack.offerPrice,
      selectedCustomizations: [],
      priceRequiresConfirmation: false,
    });
    showToast(`Added ${product.name} (${currentPack.label})`, 'success', {
      label: 'View Cart',
      onClick: openDrawer,
    });
  };

  return (
    <article
      onMouseEnter={prefetchDetail}
      onTouchStart={prefetchDetail}
      className="group flex flex-col rounded-card bg-cream-100/75 border border-maroon-700/10 shadow-warm hover:shadow-warm-lg hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden"
    >
      <Link
        to={`/product/${product.slug}`}
        className="relative h-40 sm:h-48 w-full overflow-hidden bg-cream-100 flex items-center justify-center p-2"
      >
        {mainImage?.url ? (
          <ProgressiveImage
            src={mainImage.url}
            alt={mainImage.alt || product.name}
            width={640}
            height={480}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="max-h-full max-w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-cream-100 text-maroon-700/40">
            <ImageIcon className="w-10 h-10 mb-1" />
            <span className="text-xs font-medium">Photo coming soon</span>
          </div>
        )}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
          <FoodTypeBadge foodType={product.foodType} />
        </div>
        {discountPct > 0 && (
          <span className="absolute top-3 right-3 z-10 rounded-pill bg-gold-500 text-maroon-900 px-2.5 py-0.5 text-xs font-bold shadow-sm">
            {discountPct}% OFF
          </span>
        )}
        {outOfStock && (
          <div className="absolute inset-0 bg-maroon-900/55 flex items-center justify-center">
            <span className="rounded-pill bg-cream-50 text-maroon-900 px-3 py-1 text-xs font-bold">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link to={`/product/${product.slug}`} className="block">
          <h3 className="font-heading text-lg font-semibold text-ink-900 line-clamp-2 group-hover:text-maroon-700 transition-colors min-h-[3.1rem]">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm text-ink-600 line-clamp-2 min-h-[2.6rem]">
          {product.shortDescription}
        </p>

        {activePacks.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Select pack size">
            {activePacks.map((pack, idx) => {
              const active = idx === selectedPackIdx;
              return (
                <button
                  key={pack.label}
                  type="button"
                  onClick={() => setSelectedPackIdx(idx)}
                  className={`px-2.5 py-1 rounded-pill text-xs font-medium border transition-all duration-200 ${
                    active
                      ? 'bg-maroon-700 text-cream-50 border-maroon-700 scale-[1.03]'
                      : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:border-maroon-700/50'
                  }`}
                >
                  {pack.label}
                </button>
              );
            })}
          </div>
        )}

        {currentPack && (
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-xs text-ink-600">from</span>
            <span className="text-lg font-bold text-maroon-700">
              {formatINR(currentPack.offerPrice)}
            </span>
            {currentPack.originalPrice > currentPack.offerPrice && (
              <span className="text-xs text-ink-600 line-through">
                {formatINR(currentPack.originalPrice)}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4 flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleQuickAdd}
            disabled={outOfStock || !currentPack}
            className="flex-1"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{outOfStock ? 'Unavailable' : 'Add to Cart'}</span>
          </Button>
          <Link
            to={`/product/${product.slug}`}
            aria-label={`View details for ${product.name}`}
            className="inline-flex items-center justify-center min-h-[44px] md:min-h-[38px] px-3 rounded-btn border border-maroon-700/25 text-maroon-700 hover:bg-maroon-700 hover:text-cream-50 transition-colors text-sm font-medium"
          >
            <Eye className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </article>
  );
};

export const ProductCardSkeleton: React.FC = () => (
  <div className="rounded-card bg-cream-100/75 border border-maroon-700/10 overflow-hidden">
    <div className="aspect-[4/3] w-full skeleton-shimmer" />
    <div className="p-5 space-y-3">
      <div className="h-5 w-4/5 rounded skeleton-shimmer" />
      <div className="h-4 w-full rounded skeleton-shimmer" />
      <div className="flex gap-2">
        <div className="h-6 w-12 rounded-pill skeleton-shimmer" />
        <div className="h-6 w-12 rounded-pill skeleton-shimmer" />
        <div className="h-6 w-12 rounded-pill skeleton-shimmer" />
      </div>
      <div className="h-10 w-full rounded-btn skeleton-shimmer mt-2" />
    </div>
  </div>
);
