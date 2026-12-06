import React from 'react';
import { Flame } from 'lucide-react';
import { SpiceLevel } from '../../types';

interface SpiceLevelSelectorProps {
  value: SpiceLevel;
  onChange?: (level: SpiceLevel) => void;
  readOnly?: boolean;
}

const LEVELS: Array<{ label: SpiceLevel; chillies: number }> = [
  { label: 'Mild', chillies: 1 },
  { label: 'Medium', chillies: 2 },
  { label: 'Spicy', chillies: 3 },
];

export const SpiceLevelSelector: React.FC<SpiceLevelSelectorProps> = ({
  value,
  onChange,
  readOnly = false,
}) => {
  if (readOnly) {
    const count = value === 'Spicy' ? 3 : value === 'Medium' ? 2 : 1;
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-maroon-700 bg-cream-100 px-2.5 py-1 rounded-pill border border-gold-500/30">
        <span className="inline-flex">
          {Array.from({ length: count }).map((_, i) => (
            <Flame key={i} className="w-3.5 h-3.5 text-nonveg-600 fill-nonveg-600/20" />
          ))}
        </span>
        {value} Spice
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Spice level">
      {LEVELS.map((lvl) => {
        const selected = value === lvl.label;
        return (
          <button
            key={lvl.label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange?.(lvl.label)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-pill border text-sm transition-all ${
              selected
                ? 'bg-maroon-700 text-cream-50 border-maroon-700 font-semibold shadow-warm-sm'
                : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:bg-cream-100'
            }`}
          >
            <span className="inline-flex">
              {Array.from({ length: lvl.chillies }).map((_, idx) => (
                <Flame
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    selected ? 'text-gold-300 fill-gold-300/30' : 'text-nonveg-600'
                  }`}
                />
              ))}
            </span>
            {lvl.label}
          </button>
        );
      })}
    </div>
  );
};
