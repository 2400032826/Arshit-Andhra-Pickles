import React from 'react';
import { PackageOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
  icon,
}) => (
  <div className="rounded-card bg-cream-100/70 border border-gold-500/25 p-8 sm:p-12 text-center max-w-lg mx-auto">
    <div className="w-14 h-14 mx-auto rounded-full bg-maroon-700/10 text-maroon-700 flex items-center justify-center mb-4">
      {icon || <PackageOpen className="w-7 h-7" />}
    </div>
    <h3 className="font-heading text-xl font-semibold text-ink-900">{title}</h3>
    <p className="mt-2 text-sm text-ink-600 leading-relaxed">{description}</p>
    {action && <div className="mt-6 flex justify-center">{action}</div>}
  </div>
);
