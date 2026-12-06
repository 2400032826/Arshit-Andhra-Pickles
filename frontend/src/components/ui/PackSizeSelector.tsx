import React from 'react';
import { PackSize } from '../../types';
import { formatINR } from '../../lib/utils';

interface PackSizeSelectorProps {
  packSizes: PackSize[];
  selectedLabel: string;
  onSelect: (pack: PackSize) => void;
  compact?: boolean;
}

export const PackSizeSelector: React.FC<PackSizeSelectorProps> = ({
  packSizes,
  selectedLabel,
  onSelect,
  compact = false,
}) => {
  const activePacks = packSizes.filter((p) => p.active !== false);

  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pack size">
      {activePacks.map((pack) => {
        const isSelected = pack.label === selectedLabel;
        return (
          <button
            key={pack.label}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(pack)}
            className={`rounded-pill border text-left transition-all ${
              compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm min-h-[44px]'
            } ${
              isSelected
                ? 'bg-maroon-700 text-cream-50 border-maroon-700 shadow-warm-sm font-semibold'
                : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:border-maroon-700/60 hover:bg-cream-100'
            }`}
          >
            <span>{pack.label}</span>
            {!compact && (
              <span
                className={`ml-1.5 text-xs ${
                  isSelected ? 'text-gold-300' : 'text-ink-600'
                }`}
              >
                {formatINR(pack.offerPrice)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
