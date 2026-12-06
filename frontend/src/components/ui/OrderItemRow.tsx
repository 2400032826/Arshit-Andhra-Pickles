import React from 'react';
import { Package } from 'lucide-react';
import { OrderRecord } from '../../types';
import { formatINR, optimizeImageUrl } from '../../lib/utils';
import { FoodTypeBadge } from './VegBadge';

interface OrderItemRowProps {
  item: OrderRecord['items'][number];
}

export const OrderItemRow: React.FC<OrderItemRowProps> = ({ item }) => {
  return (
    <div className="py-3 flex items-start sm:items-center justify-between gap-3 text-sm">
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {item.imageUrl ? (
          <img
            src={optimizeImageUrl(item.imageUrl, 160)}
            alt={item.productName}
            loading="lazy"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-btn object-cover border border-gold-500/25 shrink-0 bg-cream-100"
          />
        ) : (
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-btn border border-maroon-700/15 bg-cream-100 flex items-center justify-center text-maroon-700 shrink-0">
            <Package className="w-5 h-5" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <FoodTypeBadge foodType={item.foodType} compact />
            <span className="font-semibold text-ink-900 break-words">{item.productName}</span>
          </div>
          <span className="block text-xs text-ink-600 mt-0.5">
            {item.packSizeLabel} × {item.quantity}
          </span>
          {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
            <p className="text-[11px] text-ink-600 mt-0.5 break-words">
              {item.selectedCustomizations
                .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
                .join(' • ')}
            </p>
          )}
        </div>
      </div>

      <span className="font-semibold text-maroon-700 shrink-0 text-right">
        {item.priceRequiresConfirmation
          ? 'Requires confirmation'
          : formatINR(item.lineTotal)}
      </span>
    </div>
  );
};
