import React from 'react';
import { Check, XCircle, Clock } from 'lucide-react';
import { OrderStatus } from '../../types';
import { formatDateIST } from '../../lib/utils';

interface TimelineStage {
  key: string;
  label: string;
  shortLabel: string;
  matches: OrderStatus[];
}

const TIMELINE_STAGES: TimelineStage[] = [
  {
    key: 'received',
    label: 'Order Received',
    shortLabel: 'Received',
    matches: ['Pending'],
  },
  {
    key: 'confirmed',
    label: 'Order Confirmed',
    shortLabel: 'Confirmed',
    matches: ['Confirmed'],
  },
  {
    key: 'preparing',
    label: 'Order Processing / Preparing',
    shortLabel: 'Processing',
    matches: ['Preparing', 'Ready for Dispatch'],
  },
  {
    key: 'shipped',
    label: 'Dispatched / Shipped',
    shortLabel: 'Shipped',
    matches: ['Shipped'],
  },
  {
    key: 'out_for_delivery',
    label: 'Out for Delivery',
    shortLabel: 'Out for Delivery',
    matches: ['Out for Delivery'],
  },
  {
    key: 'delivered',
    label: 'Delivered',
    shortLabel: 'Delivered',
    matches: ['Delivered'],
  },
];

export const getOrderStatusBadgeClass = (status: OrderStatus): string => {
  switch (status) {
    case 'Pending':
      return 'bg-gold-300/45 text-maroon-900 border border-gold-500/40';
    case 'Confirmed':
      return 'bg-maroon-700/10 text-maroon-700 border border-maroon-700/30';
    case 'Preparing':
    case 'Ready for Dispatch':
    case 'Shipped':
    case 'Out for Delivery':
      return 'bg-gold-500/25 text-maroon-900 border border-gold-500/45';
    case 'Delivered':
      return 'bg-leaf-700/15 text-leaf-700 border border-leaf-700/35';
    case 'Cancelled':
      return 'bg-nonveg-600/10 text-nonveg-600 border border-nonveg-600/30';
    default:
      return 'bg-cream-100 text-ink-900 border border-maroon-700/15';
  }
};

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
      <div className="space-y-4">
        <div className="rounded-card border border-nonveg-600/30 bg-nonveg-600/5 p-4 sm:p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-nonveg-600 text-cream-50 flex items-center justify-center shrink-0">
            <XCircle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h4 className="font-heading text-lg font-semibold text-nonveg-600">
              Order Cancelled
            </h4>
            {cancelEntry && (
              <p className="text-sm text-ink-600 mt-1 break-words">
                {cancelEntry.note || 'This order was cancelled.'} ({formatDateIST(cancelEntry.timestamp)})
              </p>
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="rounded-card bg-cream-100/60 border border-maroon-700/10 p-4">
            <h4 className="text-sm font-semibold text-ink-900 mb-3">Status Activity Log</h4>
            <ul className="space-y-2.5">
              {[...history].reverse().map((h, i) => (
                <li
                  key={i}
                  className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs sm:text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-maroon-700">{h.status}</span>
                    {h.note && <span className="text-ink-600 break-words"> — {h.note}</span>}
                  </div>
                  <span className="text-xs text-ink-600 shrink-0">{formatDateIST(h.timestamp)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const currentIdx = TIMELINE_STAGES.findIndex((stage) =>
    stage.matches.includes(currentStatus)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {TIMELINE_STAGES.map((stage, idx) => {
          const completed =
            currentStatus === 'Delivered' ? true : currentIdx > idx;
          const isCurrent =
            currentStatus !== 'Delivered' && currentIdx === idx;

          // Match most recent timestamp recorded for any status in this stage
          const matchingEntry = [...history]
            .reverse()
            .find((h) => stage.matches.includes(h.status));

          return (
            <div
              key={stage.key}
              className={`rounded-card p-3.5 border transition-all ${
                completed
                  ? 'bg-leaf-700/10 border-leaf-700/35'
                  : isCurrent
                  ? 'bg-maroon-700/10 border-maroon-700 shadow-warm-sm ring-1 ring-maroon-700/20'
                  : 'bg-cream-100/45 border-maroon-700/10 opacity-65'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                    completed
                      ? 'bg-leaf-700 text-cream-50'
                      : isCurrent
                      ? 'bg-maroon-700 text-cream-50'
                      : 'bg-cream-100 text-ink-600 border border-maroon-700/20'
                  }`}
                >
                  {completed ? (
                    <Check className="w-4 h-4" />
                  ) : isCurrent ? (
                    <Clock className="w-3.5 h-3.5" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span
                      className={`text-xs font-bold leading-snug ${
                        completed
                          ? 'text-leaf-700'
                          : isCurrent
                          ? 'text-maroon-700'
                          : 'text-ink-600'
                      }`}
                    >
                      {stage.label}
                    </span>
                    {isCurrent && (
                      <span className="rounded-pill bg-maroon-700 text-cream-50 px-2 py-0.5 text-[10px] font-bold">
                        Current
                      </span>
                    )}
                  </div>
                  {matchingEntry ? (
                    <p className="text-[11px] text-ink-600 leading-snug mt-1">
                      {formatDateIST(matchingEntry.timestamp)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-ink-600/70 mt-1">
                      {completed ? 'Completed' : 'Pending'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {history.length > 0 && (
        <div className="rounded-card bg-cream-100/60 border border-maroon-700/10 p-4">
          <h4 className="text-sm font-semibold text-ink-900 mb-3">Status Updates History</h4>
          <ul className="space-y-2.5">
            {[...history].reverse().map((h, i) => (
              <li
                key={i}
                className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs sm:text-sm border-l-2 border-gold-500 pl-3"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-maroon-700">{h.status}</span>
                  {h.note && <span className="text-ink-600 break-words"> — {h.note}</span>}
                </div>
                <span className="text-xs text-ink-600 shrink-0">{formatDateIST(h.timestamp)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
