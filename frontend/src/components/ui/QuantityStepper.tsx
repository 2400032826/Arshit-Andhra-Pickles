import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  min = 1,
  max = 100,
  size = 'md',
}) => {
  const btnSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  return (
    <div className="inline-flex items-center rounded-btn border border-maroon-700/25 bg-cream-50 overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Decrease quantity"
        className={`${btnSize} flex items-center justify-center text-maroon-700 hover:bg-cream-100 disabled:opacity-40 transition-colors`}
      >
        <Minus className="w-4 h-4" />
      </button>
      <span
        aria-live="polite"
        className="min-w-[2.25rem] text-center font-semibold text-ink-900 text-sm md:text-base px-1"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Increase quantity"
        className={`${btnSize} flex items-center justify-center text-maroon-700 hover:bg-cream-100 disabled:opacity-40 transition-colors`}
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
};
