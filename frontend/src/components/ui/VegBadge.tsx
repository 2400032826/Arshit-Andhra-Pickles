import React from 'react';
import { FoodType } from '../../types';

interface FoodBadgeProps {
  compact?: boolean;
  className?: string;
}

export const VegBadge: React.FC<FoodBadgeProps> = ({ compact = false, className = '' }) => (
  <span
    aria-label="Vegetarian"
    className={`inline-flex items-center gap-1.5 rounded-md bg-cream-50/95 backdrop-blur-sm px-2 py-0.5 border border-veg-600/30 shadow-sm ${className}`}
  >
    <span className="w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-veg-600 flex items-center justify-center shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-veg-600" />
    </span>
    {!compact && <span className="text-[11px] font-bold tracking-wide text-veg-600">VEG</span>}
  </span>
);

export const NonVegBadge: React.FC<FoodBadgeProps> = ({ compact = false, className = '' }) => (
  <span
    aria-label="Non-Vegetarian"
    className={`inline-flex items-center gap-1.5 rounded-md bg-cream-50/95 backdrop-blur-sm px-2 py-0.5 border border-nonveg-600/30 shadow-sm ${className}`}
  >
    <span className="w-3.5 h-3.5 rounded-[3px] border-[1.5px] border-nonveg-600 flex items-center justify-center shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-nonveg-600" />
    </span>
    {!compact && (
      <span className="text-[11px] font-bold tracking-wide text-nonveg-600">NON-VEG</span>
    )}
  </span>
);

export const FoodTypeBadge: React.FC<{ foodType: FoodType; compact?: boolean; className?: string }> = ({
  foodType,
  compact,
  className,
}) =>
  foodType === 'VEG' ? (
    <VegBadge compact={compact} className={className} />
  ) : (
    <NonVegBadge compact={compact} className={className} />
  );
