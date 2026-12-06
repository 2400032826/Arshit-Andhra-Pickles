import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load content',
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="rounded-card bg-nonveg-600/5 border border-nonveg-600/25 p-6 sm:p-8 text-center max-w-lg mx-auto"
  >
    <div className="w-12 h-12 mx-auto rounded-full bg-nonveg-600/10 text-nonveg-600 flex items-center justify-center mb-3">
      <AlertTriangle className="w-6 h-6" />
    </div>
    <h3 className="font-heading text-lg font-semibold text-ink-900">{title}</h3>
    <p className="mt-1.5 text-sm text-ink-600">{message}</p>
    {onRetry && (
      <div className="mt-4">
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      </div>
    )}
  </div>
);
