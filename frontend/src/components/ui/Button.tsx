import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'gold' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-btn transition-all duration-200 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 select-none';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-maroon-700 text-cream-50 hover:bg-maroon-600 shadow-warm-sm',
    secondary:
      'bg-transparent border-2 border-maroon-700 text-maroon-700 hover:bg-maroon-700 hover:text-cream-50',
    gold: 'bg-gold-500 text-maroon-900 hover:bg-gold-300 font-semibold shadow-warm-sm',
    ghost: 'bg-transparent text-maroon-700 hover:bg-cream-100',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[44px] md:min-h-[38px] px-3.5 text-sm',
    md: 'min-h-[48px] md:min-h-[44px] px-5 text-sm md:text-base',
    lg: 'min-h-[52px] px-7 text-base',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
};
