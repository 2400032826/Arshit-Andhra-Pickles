import React from 'react';
import { calcDiscountPercent, formatINR } from '../../lib/utils';

interface PriceBlockProps {
  originalPrice: number;
  offerPrice: number;
  extraCharge?: number;
  size?: 'sm' | 'md' | 'lg';
}

export const PriceBlock: React.FC<PriceBlockProps> = ({
  originalPrice,
  offerPrice,
  extraCharge = 0,
  size = 'md',
}) => {
  const finalOffer = offerPrice + extraCharge;
  const finalOriginal = originalPrice + extraCharge;
  const savings = Math.max(0, originalPrice - offerPrice);
  const discountPct = calcDiscountPercent(originalPrice, offerPrice);

  const offerTextSize =
    size === 'lg' ? 'text-2xl md:text-3xl' : size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="flex flex-wrap items-baseline gap-2.5">
      <span className={`font-bold text-maroon-700 ${offerTextSize}`}>
        {formatINR(finalOffer)}
      </span>
      {savings > 0 && (
        <>
          <span className="text-sm text-ink-600 line-through">
            {formatINR(finalOriginal)}
          </span>
          <span className="inline-flex items-center rounded-pill bg-leaf-700/10 text-leaf-700 px-2.5 py-0.5 text-xs font-semibold">
            You save {formatINR(savings)} ({discountPct}% off)
          </span>
        </>
      )}
    </div>
  );
};
