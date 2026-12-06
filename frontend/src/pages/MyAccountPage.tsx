import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Pencil,
  Package,
  PackageSearch,
  LogOut,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Save,
  X,
} from 'lucide-react';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import { OrderRecord } from '../types';
import { CustomerSession, useCustomerAuth } from '../context/CustomerAuthContext';
import { useToast } from '../context/ToastContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { OtpLoginCard } from '../components/auth/OtpLoginCard';
import { formatDateIST, formatDateOnlyIST, formatINR, normalizeIndianMobile } from '../lib/utils';

export const MyAccountPage: React.FC = () => {
  const { customer, isLoading, updateProfile, logout } = useCustomerAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [editing, setEditing] = useState(searchParams.get('edit') === 'true');
  const [nameInput, setNameInput] = useState('');
  const [mobileInput, setMobileInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; mobile?: string }>({});
  const [formError, setFormError] = useState('');

  const profileQuery = useQuery({
    queryKey: ['customer-profile', customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      const { data } = await api.get<{ customer: CustomerSession }>('/customer/profile');
      return data.customer;
    },
  });

  const activeProfile = profileQuery.data || customer;
  const isProfileIncomplete = Boolean(
    activeProfile && (!activeProfile.name?.trim() || !activeProfile.mobile?.trim())
  );

  useEffect(() => {
    if (searchParams.get('edit') === 'true' || isProfileIncomplete) {
      setEditing(true);
    }
  }, [searchParams, isProfileIncomplete]);

  useEffect(() => {
    if (activeProfile) {
      setNameInput(activeProfile.name || '');
      setMobileInput(activeProfile.mobile || '');
    }
  }, [activeProfile]);

  const recentOrdersQuery = useQuery({
    queryKey: ['my-orders', customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      const { data } = await api.get<{ orders: OrderRecord[] }>('/orders/my');
      return data.orders;
    },
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanMobile = normalizeIndianMobile(mobileInput);
    const errors: { name?: string; mobile?: string } = {};

    if (cleanName.length < 2 || cleanName.length > 100) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      errors.mobile = 'Enter a valid 10-digit Indian mobile number.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setFormError('');
    try {
      await updateProfile({ name: cleanName, mobile: cleanMobile });
      setEditing(false);
      if (searchParams.has('edit')) {
        searchParams.delete('edit');
        setSearchParams(searchParams, { replace: true });
      }
      showToast('Profile updated successfully', 'success');
    } catch (err) {
      const serverFields = getFieldErrors(err);
      if (serverFields.length > 0) {
        const mapped: { name?: string; mobile?: string } = {};
        for (const f of serverFields) {
          if (f.field === 'name' || f.field === 'mobile') mapped[f.field] = f.message;
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
      }
      setFormError(getErrorMessage(err, 'Unable to update your profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setNameInput(activeProfile?.name || '');
    setMobileInput(activeProfile?.mobile || '');
    setFieldErrors({});
    setFormError('');
    if (searchParams.has('edit')) {
      searchParams.delete('edit');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully', 'info');
  };

  const orders = recentOrdersQuery.data || [];
  const latestOrder = orders[0];

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12 pb-24 md:pb-14">
      <Breadcrumbs items={[{ label: 'My Account' }]} />

      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          My Account
        </h1>
        <p className="text-sm sm:text-base text-ink-600 max-w-2xl">
          {customer
            ? 'Manage your profile details, view past homemade pickle orders, and track active deliveries.'
            : 'Sign in or register once using your name, mobile number, and email OTP. You stay signed in for 24 hours.'}
        </p>
        <OrnamentalDivider className="!justify-start" />
      </div>

      {isLoading ? (
        <div className="max-w-lg mx-auto h-72 rounded-card skeleton-shimmer" />
      ) : !customer ? (
        <div className="max-w-lg mx-auto">
          <OtpLoginCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Profile Details & Edit Form */}
          <div className="lg:col-span-7 rounded-card bg-cream-100/70 border border-gold-500/35 p-5 sm:p-7 shadow-warm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-maroon-700/15 pb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-maroon-700 text-gold-300 flex items-center justify-center shrink-0 font-heading text-xl font-bold">
                  {(activeProfile?.name || activeProfile?.email || 'C').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading text-xl sm:text-2xl font-bold text-maroon-700 truncate">
                    {activeProfile?.name || 'Complete Your Profile'}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-leaf-700">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Verified 24h Session
                  </span>
                </div>
              </div>

              {!editing && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditing(true)}
                  className="self-start sm:self-auto"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Profile
                </Button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
                {isProfileIncomplete && (
                  <div className="rounded-btn bg-gold-300/35 border border-gold-500/45 p-3 text-xs sm:text-sm text-maroon-900 font-medium">
                    Please complete and save your full name and 10-digit mobile number for faster checkout and order updates.
                  </div>
                )}
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-sm font-medium text-ink-900 mb-1.5"
                  >
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-name"
                      type="text"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                      }}
                      className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
                    />
                  </div>
                  {fieldErrors.name && (
                    <p className="text-xs text-nonveg-600 mt-1">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-mobile"
                    className="block text-sm font-medium text-ink-900 mb-1.5"
                  >
                    10-Digit Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      value={mobileInput}
                      onChange={(e) => {
                        setMobileInput(e.target.value);
                        if (fieldErrors.mobile) {
                          setFieldErrors((p) => ({ ...p, mobile: undefined }));
                        }
                      }}
                      className="w-full min-h-[46px] rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-base sm:text-sm text-ink-900 focus:border-maroon-700 focus:outline-none"
                    />
                  </div>
                  {fieldErrors.mobile && (
                    <p className="text-xs text-nonveg-600 mt-1">{fieldErrors.mobile}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-600 mb-1">
                    Verified Email Address (locked to your account)
                  </label>
                  <div className="rounded-btn border border-maroon-700/15 bg-cream-50/70 px-3.5 py-2.5 text-sm text-ink-600 break-all">
                    {activeProfile?.email}
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3 text-xs font-medium text-nonveg-600"
                  >
                    {formError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <Button type="submit" variant="primary" size="md" isLoading={saving}>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </Button>
                  <Button type="button" variant="ghost" size="md" onClick={handleCancelEdit}>
                    <X className="w-4 h-4" />
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-btn bg-cream-50 border border-maroon-700/10 p-4 space-y-1">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
                    <User className="w-3.5 h-3.5 text-maroon-700" /> Full Name
                  </dt>
                  <dd className="text-sm font-semibold text-ink-900 break-words">
                    {activeProfile?.name || 'Not added yet — click Edit Profile'}
                  </dd>
                </div>

                <div className="rounded-btn bg-cream-50 border border-maroon-700/10 p-4 space-y-1">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
                    <Phone className="w-3.5 h-3.5 text-maroon-700" /> Mobile Number
                  </dt>
                  <dd className="text-sm font-semibold text-ink-900">
                    {activeProfile?.mobile ? `+91 ${activeProfile.mobile}` : 'Not added yet — click Edit Profile'}
                  </dd>
                </div>

                <div className="rounded-btn bg-cream-50 border border-maroon-700/10 p-4 space-y-1 sm:col-span-2">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
                    <Mail className="w-3.5 h-3.5 text-maroon-700" /> Verified Email Address
                  </dt>
                  <dd className="text-sm font-semibold text-ink-900 break-all">
                    {activeProfile?.email}
                  </dd>
                </div>

                <div className="rounded-btn bg-cream-50 border border-maroon-700/10 p-4 space-y-1">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
                    <Calendar className="w-3.5 h-3.5 text-maroon-700" /> Account Created
                  </dt>
                  <dd className="text-sm font-semibold text-ink-900">
                    {activeProfile?.createdAt ? formatDateOnlyIST(activeProfile.createdAt) : 'Active Customer'}
                  </dd>
                </div>

                <div className="rounded-btn bg-cream-50 border border-maroon-700/10 p-4 space-y-1">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
                    <ShieldCheck className="w-3.5 h-3.5 text-leaf-700" /> Last Sign-In
                  </dt>
                  <dd className="text-sm font-semibold text-ink-900">
                    {activeProfile?.lastLoginAt ? formatDateIST(activeProfile.lastLoginAt) : 'Current session'}
                  </dd>
                </div>
              </dl>
            )}

            <div className="pt-2 border-t border-maroon-700/10 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink-600">
                Your session stays active for 24 hours across browser refreshes until you sign out.
              </p>
              <Button variant="ghost" size="sm" onClick={() => void handleLogout()}>
                <LogOut className="w-4 h-4 text-nonveg-600" />
                <span className="text-nonveg-600">Logout</span>
              </Button>
            </div>
          </div>

          {/* Account Actions & Latest Order Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-card bg-cream-50 border border-gold-500/30 p-5 sm:p-6 shadow-warm-sm space-y-4">
              <h3 className="font-heading text-lg font-bold text-maroon-700">Quick Actions</h3>
              <div className="grid grid-cols-1 gap-3">
                <Link
                  to="/my-orders"
                  className="flex items-center justify-between gap-3 rounded-btn border border-maroon-700/15 bg-cream-100/60 p-4 hover:border-maroon-700/40 transition-colors min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Package className="w-5 h-5 text-maroon-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-ink-900">My Orders</span>
                      <span className="block text-xs text-ink-600 truncate">
                        {orders.length} order{orders.length === 1 ? '' : 's'} placed
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-maroon-700 shrink-0" />
                </Link>

                <Link
                  to="/track-order"
                  className="flex items-center justify-between gap-3 rounded-btn border border-maroon-700/15 bg-cream-100/60 p-4 hover:border-maroon-700/40 transition-colors min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PackageSearch className="w-5 h-5 text-maroon-700 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-ink-900">Track Orders</span>
                      <span className="block text-xs text-ink-600 truncate">
                        Live 6-stage preparation &amp; delivery updates
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-maroon-700 shrink-0" />
                </Link>
              </div>
            </div>

            {latestOrder && (
              <div className="rounded-card bg-cream-100/50 border border-maroon-700/15 p-5 sm:p-6 shadow-warm-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-maroon-700">
                    Latest Order
                  </span>
                  <span className="rounded-pill bg-maroon-700 text-cream-50 px-2.5 py-0.5 text-[11px] font-bold">
                    {latestOrder.status}
                  </span>
                </div>
                <div>
                  <p className="font-heading text-lg font-bold text-ink-900">
                    {latestOrder.orderNumber}
                  </p>
                  <p className="text-xs text-ink-600 mt-0.5">
                    {formatDateIST(latestOrder.createdAt)} • {formatINR(latestOrder.grandTotal)}
                  </p>
                  {latestOrder.expectedDeliveryDate && (
                    <p className="text-xs font-medium text-leaf-700 mt-1">
                      Expected Delivery: {formatDateOnlyIST(latestOrder.expectedDeliveryDate)}
                    </p>
                  )}
                </div>
                <Link
                  to={`/track-order?order=${encodeURIComponent(latestOrder.orderNumber)}`}
                  className="block"
                >
                  <Button variant="gold" size="sm" fullWidth>
                    Track Latest Order
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
