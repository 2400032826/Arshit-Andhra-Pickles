import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2, Tag } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { StoreSettingsAdmin } from '../types';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

export const AdminBannersPage: React.FC = () => {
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

  const addBanner = () => {
    setSettings({
      ...settings,
      banners: [
        ...settings.banners,
        {
          title: '',
          subtitle: '',
          badgeText: '',
          ctaText: 'Shop Now',
          ctaLink: '/shop',
          imageUrl: '',
          active: true,
          displayOrder: settings.banners.length + 1,
        },
      ],
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      showToast('Banners & offers saved', 'success');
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
            Banners &amp; Promotional Offers
          </h1>
          <p className="text-sm text-ink-600">
            The Special Offers section on the storefront stays hidden unless you publish active banners here.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={addBanner}>
            <Plus className="w-4 h-4" /> Add Banner
          </Button>
          <Button variant="primary" size="sm" isLoading={saving} onClick={handleSave}>
            <Save className="w-4 h-4" /> Save
          </Button>
        </div>
      </div>

      {settings.banners.length === 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 p-10 text-center space-y-2">
          <Tag className="w-8 h-8 text-maroon-700/40 mx-auto" />
          <p className="text-sm text-ink-600">
            No promotional banners configured yet. Click &ldquo;Add Banner&rdquo; to create a genuine seasonal offer.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {settings.banners.map((b, idx) => (
            <div
              key={idx}
              className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Banner Title *"
                  value={b.title}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, title: e.target.value } : item
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Badge text (e.g. Festival Special)"
                  value={b.badgeText || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, badgeText: e.target.value } : item
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Subtitle"
                  value={b.subtitle}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, subtitle: e.target.value } : item
                      ),
                    })
                  }
                  className="sm:col-span-2 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="CTA Button Text (e.g. Shop Now)"
                  value={b.ctaText}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, ctaText: e.target.value } : item
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="CTA Link (e.g. /shop)"
                  value={b.ctaLink}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, ctaLink: e.target.value } : item
                      ),
                    })
                  }
                  className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Background Image URL (optional Cloudinary URL)"
                  value={b.imageUrl || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      banners: settings.banners.map((item, i) =>
                        i === idx ? { ...item, imageUrl: e.target.value } : item
                      ),
                    })
                  }
                  className="sm:col-span-2 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={b.active}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        banners: settings.banners.map((item, i) =>
                          i === idx ? { ...item, active: e.target.checked } : item
                        ),
                      })
                    }
                    className="accent-maroon-700"
                  />
                  Active on storefront
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = {
                      ...settings,
                      banners: settings.banners.filter((_, i) => i !== idx),
                    };
                    setSettings(updated);
                    setSaving(true);
                    try {
                      await api.put('/admin/settings', updated);
                      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
                      showToast('Banner deleted', 'success');
                    } catch (err) {
                      showToast(getErrorMessage(err), 'error');
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="text-nonveg-600 p-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
