import React from 'react';
import { Check, XCircle, Clock } from 'lucide-react';
import { OrderStatus } from '../../types';
import { formatDateIST } from '../../lib/utils';

const FLOW_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
];

interface OrderStatusStepperProps {
  currentStatus: OrderStatus;
  history?: Array<{
    status: OrderStatus;
    timestamp: string;
    note?: string;
  }>;
}

export const OrderStatusStepper: React.FC<OrderStatusStepperProps> = ({
  currentStatus,
  history = [],
}) => {
  if (currentStatus === 'Cancelled') {
    const cancelEntry = [...history].reverse().find((h) => h.status === 'Cancelled');
    return (
      <div className="rounded-card border border-nonveg-600/30 bg-nonveg-600/5 p-5 flex items-start gap-4">
        <div className="w-10 h-10 rounded-full bg-nonveg-600 text-cream-50 flex items-center justify-center shrink-0">
          <XCircle className="w-6 h-6" />
        </div>
        <div>
          <h4 className="font-heading text-lg font-semibold text-nonveg-600">
            Order Cancelled
          </h4>
          {cancelEntry && (
            <p className="text-sm text-ink-600 mt-1">
              {cancelEntry.note || 'This order was cancelled.'} ({formatDateIST(cancelEntry.timestamp)})
            </p>
          )}
        </div>
      </div>
    );
  }

  const currentIdx = FLOW_STEPS.indexOf(currentStatus);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {FLOW_STEPS.map((step, idx) => {
          const completed = idx < currentIdx || currentStatus === 'Delivered';
          const isCurrent = idx === currentIdx && currentStatus !== 'Delivered';
          const entry = [...history].reverse().find((h) => h.status === step);

          return (
            <div
              key={step}
              className={`rounded-card p-3.5 border transition-all ${
                completed
                  ? 'bg-leaf-700/10 border-leaf-700/35'
                  : isCurrent
                  ? 'bg-maroon-700/10 border-maroon-700 shadow-warm-sm'
                  : 'bg-cream-100/50 border-maroon-700/10 opacity-70'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    completed
                      ? 'bg-leaf-700 text-cream-50'
                      : isCurrent
                      ? 'bg-maroon-700 text-cream-50'
                      : 'bg-cream-100 text-ink-600 border border-maroon-700/20'
                  }`}
                >
                  {completed ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isCurrent ? (
                    <Clock className="w-3.5 h-3.5" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span
                  className={`text-xs font-bold ${
                    completed
                      ? 'text-leaf-700'
                      : isCurrent
                      ? 'text-maroon-700'
                      : 'text-ink-600'
                  }`}
                >
                  {step}
                </span>
              </div>
              {entry ? (
                <p className="text-[11px] text-ink-600 leading-snug">
                  {formatDateIST(entry.timestamp)}
                </p>
              ) : (
                <p className="text-[11px] text-ink-600/70">Awaiting</p>
              )}
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="rounded-card bg-cream-100/60 border border-maroon-700/10 p-4">
          <h4 className="text-sm font-semibold text-ink-900 mb-3">Status Timeline</h4>
          <ul className="space-y-2.5">
            {[...history].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold text-maroon-700">{h.status}</span>
                  {h.note && <span className="text-ink-600"> — {h.note}</span>}
                </div>
                <span className="text-xs text-ink-600">{formatDateIST(h.timestamp)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
