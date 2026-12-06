import React from 'react';

export const OrnamentalDivider: React.FC<{ className?: string; light?: boolean }> = ({
  className = '',
  light = false,
}) => {
  const stroke = light ? '#E6CF8F' : '#C9A24B';
  return (
    <div className={`flex items-center justify-center gap-3 my-3 ${className}`} aria-hidden="true">
      <span className="h-px w-10 sm:w-14 bg-gold-500/50" />
      <svg width="28" height="14" viewBox="0 0 28 14" fill="none">
        <path
          d="M14 1L17.5 7L14 13L10.5 7L14 1Z"
          stroke={stroke}
          strokeWidth="1.4"
          fill={stroke}
          fillOpacity="0.2"
        />
        <circle cx="4" cy="7" r="1.5" fill={stroke} />
        <circle cx="24" cy="7" r="1.5" fill={stroke} />
      </svg>
      <span className="h-px w-10 sm:w-14 bg-gold-500/50" />
    </div>
  );
};
