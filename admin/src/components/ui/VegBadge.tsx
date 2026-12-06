import React from 'react';
import { FoodType } from '../../types';

export const FoodTypeBadge: React.FC<{ foodType: FoodType; compact?: boolean }> = ({
  foodType,
  compact = false,
}) => {
  const isVeg = foodType === 'VEG';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md bg-cream-50 px-2 py-0.5 border ${
        isVeg ? 'border-veg-600/30' : 'border-nonveg-600/30'
      }`}
    >
      <span
        className={`w-3.5 h-3.5 rounded-[3px] border-[1.5px] flex items-center justify-center shrink-0 ${
          isVeg ? 'border-veg-600' : 'border-nonveg-600'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${isVeg ? 'bg-veg-600' : 'bg-nonveg-600'}`}
        />
      </span>
      {!compact && (
        <span
          className={`text-[11px] font-bold tracking-wide ${
            isVeg ? 'text-veg-600' : 'text-nonveg-600'
          }`}
        >
          {foodType}
        </span>
      )}
    </span>
  );
};
