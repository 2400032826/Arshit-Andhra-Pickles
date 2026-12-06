import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { StoreSettingsAdmin } from '../types';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

export const AdminSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState<StoreSettingsAdmin | null>(null);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(false);
  const [saving, setSaving] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const { data } = await api.get<{
        settings: StoreSettingsAdmin;
        cloudinaryConfigured: boolean;
      }>('/admin/settings');
      return data;
    },
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm(settingsQuery.data.settings);
      setCloudinaryConfigured(settingsQuery.data.cloudinaryConfigured);
    }
  }, [settingsQuery.data]);

  if (settingsQuery.isLoading || !form) {
    return <div className="h-96 rounded-card skeleton-shimmer" />;
  }

  if (settingsQuery.isError) {
    return (
      <ErrorState
        message={getErrorMessage(settingsQuery.error)}
        onRetry={() => settingsQuery.refetch()}
      />
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/settings', {
        ...form,
        latitude: Number(form.latitude) || 16.398106,
        longitude: Number(form.longitude) || 77.362017,
        deliveryCharge: Number(form.deliveryCharge) || 0,
        freeDeliveryThreshold: Number(form.freeDeliveryThreshold) || 0,
        minimumOrderAmount: Number(form.minimumOrderAmount) || 0,
        customPickleDefaultPrice:
          form.customPickleDefaultPrice !== null &&
          form.customPickleDefaultPrice !== undefined &&
          String(form.customPickleDefaultPrice) !== ''
            ? Number(form.customPickleDefaultPrice)
            : null,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      showToast('Store settings saved successfully', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Store Settings
          </h1>
          <p className="text-sm text-ink-600">
            Configure store contact info, delivery pricing, COD/UPI, hero copy, trust claims, and policies.
          </p>
        </div>
        <Button type="submit" variant="primary" isLoading={saving} className="whitespace-nowrap shrink-0">
          <Save className="w-4 h-4" /> Save Settings
        </Button>
      </div>

      <div
        className={`rounded-card p-4 border text-xs ${
          cloudinaryConfigured
            ? 'bg-leaf-700/10 border-leaf-700/30 text-leaf-700'
            : 'bg-gold-300/30 border-gold-500/40 text-maroon-900'
        }`}
      >
        <strong>Cloudinary Image Upload Status:</strong>{' '}
        {cloudinaryConfigured
          ? 'Configured on server (signed uploads ready).'
          : 'Not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to backend .env to enable direct Cloudinary uploads.'}
      </div>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          Brand &amp; Contact Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Store Name</label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              WhatsApp Order Number (10 digits)
            </label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Phone (optional)</label>
            <input
              type="text"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Public Email (optional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Contact Form Notification Email (optional)
            </label>
            <input
              type="email"
              value={form.notificationEmail || ''}
              onChange={(e) => setForm({ ...form, notificationEmail: e.target.value })}
              placeholder="Defaults to Public Email"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Logo URL</label>
            <input
              type="text"
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Store Address (optional)</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-maroon-700/10">
          <div>
            <label className="block text-xs font-semibold mb-1">Map Latitude</label>
            <input
              type="number"
              step="any"
              value={form.latitude ?? 16.398106}
              onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Map Longitude</label>
            <input
              type="number"
              step="any"
              value={form.longitude ?? 77.362017}
              onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-maroon-700/10 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Business Hours &amp; Open/Closed Status</span>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.businessHours?.enabled ?? true}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessHours: {
                      ...(form.businessHours || {
                        daysLabel: 'Mon – Sun',
                        openTime: '09:00',
                        closeTime: '21:00',
                        closedDays: [],
                      }),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="accent-maroon-700"
              />
              Show Open/Closed Indicator
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                Days Label
              </label>
              <input
                type="text"
                value={form.businessHours?.daysLabel || 'Mon – Sun'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessHours: {
                      ...(form.businessHours || {
                        enabled: true,
                        openTime: '09:00',
                        closeTime: '21:00',
                        closedDays: [],
                      }),
                      daysLabel: e.target.value,
                    },
                  })
                }
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                Opening Time (IST)
              </label>
              <input
                type="time"
                value={form.businessHours?.openTime || '09:00'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessHours: {
                      ...(form.businessHours || {
                        enabled: true,
                        daysLabel: 'Mon – Sun',
                        closeTime: '21:00',
                        closedDays: [],
                      }),
                      openTime: e.target.value,
                    },
                  })
                }
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                Closing Time (IST)
              </label>
              <input
                type="time"
                value={form.businessHours?.closeTime || '21:00'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    businessHours: {
                      ...(form.businessHours || {
                        enabled: true,
                        daysLabel: 'Mon – Sun',
                        openTime: '09:00',
                        closedDays: [],
                      }),
                      closeTime: e.target.value,
                    },
                  })
                }
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-maroon-700/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Instagram URL (optional)</label>
            <input
              type="url"
              value={form.socialLinks?.instagram || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...(form.socialLinks || {}), instagram: e.target.value },
                })
              }
              placeholder="https://instagram.com/..."
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Facebook URL (optional)</label>
            <input
              type="url"
              value={form.socialLinks?.facebook || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...(form.socialLinks || {}), facebook: e.target.value },
                })
              }
              placeholder="https://facebook.com/..."
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">YouTube URL (optional)</label>
            <input
              type="url"
              value={form.socialLinks?.youtube || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...(form.socialLinks || {}), youtube: e.target.value },
                })
              }
              placeholder="https://youtube.com/..."
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          Delivery, Custom Batches &amp; Payments
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Delivery Charge (₹)</label>
            <input
              type="number"
              min={0}
              value={form.deliveryCharge}
              onChange={(e) => setForm({ ...form, deliveryCharge: Number(e.target.value) })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Free Delivery Above (₹)</label>
            <input
              type="number"
              min={0}
              value={form.freeDeliveryThreshold}
              onChange={(e) =>
                setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })
              }
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Minimum Order (₹)</label>
            <input
              type="number"
              min={0}
              value={form.minimumOrderAmount}
              onChange={(e) =>
                setForm({ ...form, minimumOrderAmount: Number(e.target.value) })
              }
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Est. Delivery Days (blank = manual)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              placeholder="e.g. 4"
              value={form.estimatedDeliveryDays ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  estimatedDeliveryDays: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-maroon-700/10">
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.customPickleRequestEnabled}
              onChange={(e) =>
                setForm({ ...form, customPickleRequestEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-maroon-700"
            />
            Allow Custom Pickle Requests
          </label>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Default Custom Pickle Price (blank = Requires confirmation)
            </label>
            <input
              type="number"
              min={0}
              value={form.customPickleDefaultPrice ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  customPickleDefaultPrice: e.target.value ? Number(e.target.value) : null,
                })
              }
              placeholder="Requires confirmation"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-maroon-700/10 space-y-3">
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.paymentConfig.codEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentConfig: { ...form.paymentConfig, codEnabled: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-maroon-700"
              />
              Enable Cash on Delivery (COD)
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.paymentConfig.upiEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentConfig: { ...form.paymentConfig, upiEnabled: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-maroon-700"
              />
              Enable Manual UPI Payment
            </label>
          </div>
          {form.paymentConfig.upiEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-cream-50 p-3 rounded-btn">
              <div>
                <label className="block text-xs font-semibold mb-1">Store UPI ID *</label>
                <input
                  type="text"
                  value={form.paymentConfig.upiId}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      paymentConfig: { ...form.paymentConfig, upiId: e.target.value },
                    })
                  }
                  placeholder="yourname@upi"
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">UPI Display Name</label>
                <input
                  type="text"
                  value={form.paymentConfig.upiDisplayName}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      paymentConfig: {
                        ...form.paymentConfig,
                        upiDisplayName: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          Homepage Hero &amp; Verified Trust Claims
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Hero Headline</label>
            <input
              type="text"
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Hero Image URL (optional)</label>
            <input
              type="text"
              value={form.heroImageUrl}
              onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
              placeholder="Cloudinary URL (optional)"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Hero Subtitle</label>
          <textarea
            rows={2}
            value={form.heroSubtitle}
            onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">
              Hero Trust Chips (only add claims you guarantee)
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm({
                  ...form,
                  trustClaims: [...form.trustClaims, { text: '', enabled: true }],
                })
              }
            >
              <Plus className="w-3.5 h-3.5" /> Add Claim
            </Button>
          </div>
          {form.trustClaims.map((tc, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={tc.enabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    trustClaims: form.trustClaims.map((item, i) =>
                      i === idx ? { ...item, enabled: e.target.checked } : item
                    ),
                  })
                }
                className="w-4 h-4 accent-maroon-700"
              />
              <input
                type="text"
                value={tc.text}
                onChange={(e) =>
                  setForm({
                    ...form,
                    trustClaims: form.trustClaims.map((item, i) =>
                      i === idx ? { ...item, text: e.target.value } : item
                    ),
                  })
                }
                className="flex-1 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    trustClaims: form.trustClaims.filter((_, i) => i !== idx),
                  })
                }
                className="text-nonveg-600 p-1.5"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          About Story &amp; Policies
        </h2>
        <div>
          <label className="block text-xs font-semibold mb-1">About Headline</label>
          <input
            type="text"
            value={form.aboutStory.headline}
            onChange={(e) =>
              setForm({
                ...form,
                aboutStory: { ...form.aboutStory, headline: e.target.value },
              })
            }
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">About Story Body</label>
          <textarea
            rows={3}
            value={form.aboutStory.body}
            onChange={(e) =>
              setForm({
                ...form,
                aboutStory: { ...form.aboutStory, body: e.target.value },
              })
            }
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">About Image URL (optional)</label>
          <input
            type="text"
            value={form.aboutStory.imageUrl || ''}
            onChange={(e) =>
              setForm({
                ...form,
                aboutStory: { ...form.aboutStory, imageUrl: e.target.value },
              })
            }
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Terms &amp; Conditions</label>
          <textarea
            rows={3}
            value={form.termsAndConditions}
            onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Privacy Policy</label>
          <textarea
            rows={3}
            value={form.privacyPolicy}
            onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
          />
        </div>
      </section>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="lg" isLoading={saving}>
          <Save className="w-4 h-4" /> Save All Settings
        </Button>
      </div>
    </form>
  );
};
