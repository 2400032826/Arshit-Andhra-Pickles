import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2, Star } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { StoreSettingsAdmin } from '../types';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

export const AdminTestimonialsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<StoreSettingsAdmin | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const { data } = await api.get<{ settings: StoreSettingsAdmin }>('/admin/settings');
      return data.settings;
    },
  });

  useEffect(() => {
    if (query.data) setSettings(query.data);
  }, [query.data]);

  if (query.isLoading || !settings) return <div className="h-64 rounded-card skeleton-shimmer" />;
  if (query.isError) return <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />;

  const addReview = () => {
    setSettings({
      ...settings,
      testimonials: [
        ...settings.testimonials,
        {
          customerName: '',
          location: '',
          rating: 5,
          comment: '',
          active: true,
          createdAt: new Date().toISOString(),
        },
      ],
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      showToast('Testimonials saved', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Testimonials (Genuine Reviews Only)
          </h1>
          <p className="text-sm text-ink-600">
            The storefront hides the reviews section unless you add genuine customer testimonials here.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={addReview}>
            <Plus className="w-4 h-4" /> Add Review
          </Button>
          <Button variant="primary" size="sm" isLoading={saving} onClick={handleSave}>
            <Save className="w-4 h-4" /> Save
          </Button>
        </div>
      </div>

      {settings.testimonials.length === 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 p-10 text-center space-y-2">
          <Star className="w-8 h-8 text-gold-500 mx-auto" />
          <p className="text-sm text-ink-600">
            No customer testimonials added yet. Click &ldquo;Add Review&rdquo; when you receive verified feedback from a real customer.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {settings.testimonials.map((rev, idx) => (
            <div
              key={idx}
              className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Customer name *"
                  value={rev.customerName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      testimonials: settings.testimonials.map((t, i) =>
                        i === idx ? { ...t, customerName: e.target.value } : t
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="City / Location (optional)"
                  value={rev.location}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      testimonials: settings.testimonials.map((t, i) =>
                        i === idx ? { ...t, location: e.target.value } : t
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={rev.rating}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        testimonials: settings.testimonials.map((t, i) =>
                          i === idx ? { ...t, rating: Number(e.target.value) } : t
                        ),
                      })
                    }
                    className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={rev.active}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          testimonials: settings.testimonials.map((t, i) =>
                            i === idx ? { ...t, active: e.target.checked } : t
                          ),
                        })
                      }
                      className="accent-maroon-700"
                    />
                    Show
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        testimonials: settings.testimonials.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-nonveg-600 p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Customer review text *"
                value={rev.comment}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    testimonials: settings.testimonials.map((t, i) =>
                      i === idx ? { ...t, comment: e.target.value } : t
                    ),
                  })
                }
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
