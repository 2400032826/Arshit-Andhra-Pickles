import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right' | 'bottom';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  open,
  onClose,
  title,
  side = 'right',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const positionClass =
    side === 'left'
      ? 'inset-y-0 left-0 w-full max-w-sm'
      : side === 'bottom'
      ? 'inset-x-0 bottom-0 max-h-[85vh] rounded-t-card'
      : 'inset-y-0 right-0 w-full max-w-md';

  return (
    <div
      className="fixed inset-0 z-[60] bg-maroon-900/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`fixed ${positionClass} bg-cream-50 shadow-warm-lg flex flex-col border-l border-gold-500/20`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-maroon-700/15 bg-cream-100/70">
          <h2 className="font-heading text-xl font-semibold text-maroon-700">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 rounded-btn text-ink-600 hover:bg-maroon-700/10 hover:text-maroon-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="border-t border-maroon-700/15 bg-cream-100/60 p-4 sm:p-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
