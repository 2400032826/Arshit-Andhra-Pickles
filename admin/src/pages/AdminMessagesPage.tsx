import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, MessageCircle, Trash2, CheckCircle2, MailOpen, Inbox } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { formatDateIST } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

interface ContactMessageRecord {
  _id: string;
  name: string;
  mobile: string;
  email: string;
  message: string;
  status: 'unread' | 'read' | 'replied';
  createdAt: string;
}

export const AdminMessagesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'unread' | 'read' | 'replied'>('all');

  const query = useQuery({
    queryKey: ['admin-messages', filter],
    queryFn: async () => {
      const { data } = await api.get<{
        messages: ContactMessageRecord[];
        unreadCount: number;
      }>(`/admin/messages?status=${filter}`);
      return data;
    },
  });

  const updateStatus = async (id: string, status: 'unread' | 'read' | 'replied') => {
    try {
      await api.patch(`/admin/messages/${id}/status`, { status });
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
      showToast(`Marked as ${status}`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const deleteMsg = async (id: string) => {
    if (!window.confirm('Delete this enquiry permanently?')) return;
    try {
      await api.delete(`/admin/messages/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-messages'] });
      showToast('Message deleted', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const statusBadge = (s: ContactMessageRecord['status']) => {
    if (s === 'unread') return 'bg-maroon-700 text-cream-50';
    if (s === 'replied') return 'bg-leaf-700/15 text-leaf-700';
    return 'bg-cream-100 text-ink-600';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Customer Enquiries ({query.data?.unreadCount ?? 0} unread)
          </h1>
          <p className="text-sm text-ink-600">
            Messages submitted from the storefront Contact Us form.
          </p>
        </div>
        <div className="flex gap-2">
          {(['all', 'unread', 'read', 'replied'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-2 rounded-pill text-xs font-semibold border capitalize ${
                filter === tab
                  ? 'bg-maroon-700 text-cream-50 border-maroon-700'
                  : 'bg-white text-ink-900 border-maroon-700/15 hover:bg-cream-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {query.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : !query.data || query.data.messages.length === 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 p-12 text-center space-y-2">
          <Inbox className="w-8 h-8 text-maroon-700/40 mx-auto" />
          <p className="text-sm text-ink-600">No enquiries in this view yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {query.data.messages.map((msg) => {
            const digits = msg.mobile.replace(/\D/g, '');
            const waPhone = digits.length === 10 ? `91${digits}` : digits;
            const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(
              `Hello ${msg.name}, thank you for contacting Sri Arshith Andhra Pickles regarding your message.`
            )}`;
            const mailHref = `mailto:${msg.email}?subject=${encodeURIComponent(
              'Re: Your Enquiry — Sri Arshith Andhra Pickles'
            )}`;

            return (
              <div
                key={msg._id}
                className={`rounded-card bg-white border p-5 shadow-warm-sm space-y-3 ${
                  msg.status === 'unread'
                    ? 'border-maroon-700/40 ring-1 ring-maroon-700/10'
                    : 'border-maroon-700/10'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-heading text-lg font-bold text-ink-900">
                        {msg.name}
                      </h2>
                      <span
                        className={`rounded-pill px-2.5 py-0.5 text-[11px] font-semibold uppercase ${statusBadge(
                          msg.status
                        )}`}
                      >
                        {msg.status}
                      </span>
                    </div>
                    <p className="text-xs text-ink-600 mt-0.5">
                      Mobile: <strong>{msg.mobile}</strong> • Email:{' '}
                      <strong>{msg.email}</strong> • {formatDateIST(msg.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a href={mailHref} onClick={() => void updateStatus(msg._id, 'replied')}>
                      <Button variant="secondary" size="sm">
                        <Mail className="w-3.5 h-3.5" /> Reply Email
                      </Button>
                    </a>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void updateStatus(msg._id, 'replied')}
                    >
                      <Button
                        variant="primary"
                        size="sm"
                        className="bg-veg-600 hover:bg-leaf-700"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </Button>
                    </a>
                    {msg.status === 'unread' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void updateStatus(msg._id, 'read')}
                      >
                        <MailOpen className="w-3.5 h-3.5" /> Mark Read
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void updateStatus(msg._id, 'unread')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Unread
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void deleteMsg(msg._id)}
                      className="text-nonveg-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                <p className="text-sm text-ink-900 bg-cream-50 rounded-btn p-3.5 border border-maroon-700/10 whitespace-pre-line">
                  {msg.message}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
