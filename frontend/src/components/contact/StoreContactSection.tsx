import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Clock,
  Navigation,
  ExternalLink,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { api, getErrorMessage, getFieldErrors } from '../../lib/api';
import { useStorefront } from '../../context/StorefrontContext';
import { useToast } from '../../context/ToastContext';
import { buildGenericWhatsAppUrl, getStoreOpenStatus } from '../../lib/utils';
import { Button } from '../ui/Button';
import { OrnamentalDivider } from '../ui/OrnamentalDivider';

const normalizeMobile = (raw: string): string => {
  let digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.trim();
};

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  mobile: z
    .string()
    .trim()
    .transform(normalizeMobile)
    .refine((v) => /^[6-9]\d{9}$/.test(v), {
      message: 'Enter a valid 10-digit Indian mobile number',
    }),
  email: z.string().trim().email('Enter a valid email address').max(160),
  message: z
    .string()
    .trim()
    .min(5, 'Please write a message (at least 5 characters)')
    .max(2000),
  website: z.string().optional(),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const CompactHomeContactBlock: React.FC = () => {
  const { settings } = useStorefront();
  const openStatus = getStoreOpenStatus(settings.businessHours);
  const lat = settings.latitude ?? 16.398106;
  const lng = settings.longitude ?? 77.362017;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <section className="py-16 md:py-20 bg-cream-100/70 border-t border-gold-500/20">
      <div className="max-w-container mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
            Visit or Message Us Anytime
          </h2>
          <OrnamentalDivider />
          {openStatus.enabled && (
            <div className="inline-flex items-center gap-2 rounded-pill bg-cream-50 border border-gold-500/35 px-4 py-1.5 text-xs font-medium text-ink-900 mt-1">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  openStatus.isOpen ? 'bg-veg-600' : 'bg-nonveg-600'
                }`}
              />
              <span className="font-bold">{openStatus.label}</span>
              <span className="text-ink-600">• {openStatus.scheduleText}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
          {settings.contactPhone && (
            <a
              href={`tel:+91${settings.contactPhone.replace(/\D/g, '')}`}
              className="w-full sm:w-64 rounded-card bg-cream-50 border border-maroon-700/12 p-5 shadow-warm-sm hover:shadow-warm hover:-translate-y-0.5 transition-all flex items-center gap-4 min-h-[76px]"
            >
              <div className="w-11 h-11 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-ink-600 block">Call Us</span>
                <span className="text-sm font-bold text-maroon-700 block truncate">
                  +91 {settings.contactPhone}
                </span>
              </div>
            </a>
          )}

          <a
            href={buildGenericWhatsAppUrl(
              settings.whatsappNumber,
              'Hello Sri Arshith Andhra Pickles! I would like to ask about your homemade pickles.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-64 rounded-card bg-cream-50 border border-veg-600/25 p-5 shadow-warm-sm hover:shadow-warm hover:-translate-y-0.5 transition-all flex items-center gap-4 min-h-[76px]"
          >
            <div className="w-11 h-11 rounded-btn bg-veg-600/10 text-veg-600 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs text-ink-600 block">WhatsApp Order &amp; Chat</span>
              <span className="text-sm font-bold text-veg-600 block">
                +91 {settings.whatsappNumber}
              </span>
            </div>
          </a>

          {settings.email && (
            <a
              href={`mailto:${settings.email}?subject=${encodeURIComponent(
                'Enquiry — Sri Arshith Andhra Pickles'
              )}`}
              className="w-full sm:w-64 rounded-card bg-cream-50 border border-maroon-700/12 p-5 shadow-warm-sm hover:shadow-warm hover:-translate-y-0.5 transition-all flex items-center gap-4 min-h-[76px]"
            >
              <div className="w-11 h-11 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs text-ink-600 block">Email</span>
                <span className="text-sm font-bold text-maroon-700 block truncate">
                  {settings.email}
                </span>
              </div>
            </a>
          )}

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-64 rounded-card bg-cream-50 border border-maroon-700/12 p-5 shadow-warm-sm hover:shadow-warm hover:-translate-y-0.5 transition-all flex items-center gap-4 min-h-[76px]"
          >
            <div className="w-11 h-11 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs text-ink-600 block">Store Location</span>
              <span className="text-sm font-bold text-maroon-700 block truncate">
                {settings.address || 'Get Directions on Map'}
              </span>
            </div>
          </a>
        </div>

        <div className="text-center mt-8">
          <Link to="/contact">
            <Button variant="secondary" size="sm">
              Open Full Contact &amp; Map Page
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

export const FullContactExperience: React.FC = () => {
  const { settings } = useStorefront();
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState('');
  const [serverError, setServerError] = useState('');

  const openStatus = getStoreOpenStatus(settings.businessHours);
  const lat = settings.latitude ?? 16.398106;
  const lng = settings.longitude ?? 77.362017;
  const googleMapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const embedUrl = `https://www.google.com/maps?q=${lat},${lng}&z=15&output=embed`;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitting(true);
    setServerError('');
    setSubmittedSuccess('');
    try {
      const { data } = await api.post<{ message: string }>('/contact', {
        name: values.name,
        mobile: normalizeMobile(values.mobile),
        email: values.email,
        message: values.message,
        website: values.website || '',
      });
      setSubmittedSuccess(
        data.message || 'Thank you! Your message has been received.'
      );
      showToast('Enquiry sent successfully', 'success');
      reset();
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      for (const fe of fieldErrors) {
        const key = fe.field as keyof ContactFormValues;
        if (['name', 'mobile', 'email', 'message'].includes(key)) {
          setError(key, { type: 'server', message: fe.message });
        }
      }
      const msg = getErrorMessage(err, 'Unable to send your message right now.');
      setServerError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Open / Closed Status & Contact Cards */}
      <div className="text-center">
        {openStatus.enabled && (
          <div className="inline-flex items-center gap-2 rounded-pill bg-cream-100 border border-gold-500/40 px-4 py-2 text-xs sm:text-sm font-medium text-ink-900 mb-8">
            <Clock className="w-4 h-4 text-maroon-700" />
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                openStatus.isOpen ? 'bg-veg-600' : 'bg-nonveg-600'
              }`}
            />
            <strong className={openStatus.isOpen ? 'text-veg-600' : 'text-nonveg-600'}>
              {openStatus.label}
            </strong>
            <span className="text-ink-600">• {openStatus.scheduleText}</span>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-5 text-left">
          {settings.contactPhone && (
            <a
              href={`tel:+91${settings.contactPhone.replace(/\D/g, '')}`}
              className="w-full sm:w-64 rounded-card bg-cream-100/70 border border-gold-500/25 p-5 hover:shadow-warm transition-all space-y-2 min-h-[116px]"
            >
              <div className="w-10 h-10 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </div>
              <h2 className="font-heading text-lg font-semibold text-ink-900">Call Store</h2>
              <span className="text-sm text-maroon-700 font-semibold block">
                +91 {settings.contactPhone}
              </span>
            </a>
          )}

          <a
            href={buildGenericWhatsAppUrl(
              settings.whatsappNumber,
              'Hello Sri Arshith Andhra Pickles! I would like to enquire about your homemade pickles.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-64 rounded-card bg-cream-100/70 border border-veg-600/25 p-5 hover:shadow-warm transition-all space-y-2 min-h-[116px]"
          >
            <div className="w-10 h-10 rounded-btn bg-veg-600/10 text-veg-600 flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <h2 className="font-heading text-lg font-semibold text-ink-900">WhatsApp</h2>
            <span className="text-sm text-veg-600 font-semibold block">
              +91 {settings.whatsappNumber} (Tap to Chat)
            </span>
          </a>

          {settings.email && (
            <a
              href={`mailto:${settings.email}?subject=${encodeURIComponent(
                'Enquiry — Sri Arshith Andhra Pickles'
              )}`}
              className="w-full sm:w-64 rounded-card bg-cream-100/70 border border-gold-500/25 p-5 hover:shadow-warm transition-all space-y-2 min-h-[116px]"
            >
              <div className="w-10 h-10 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <h2 className="font-heading text-lg font-semibold text-ink-900">Email</h2>
              <span className="text-sm text-maroon-700 font-medium break-all block">
                {settings.email}
              </span>
            </a>
          )}

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-64 rounded-card bg-cream-100/70 border border-gold-500/25 p-5 hover:shadow-warm transition-all space-y-2 min-h-[116px]"
          >
            <div className="w-10 h-10 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="font-heading text-lg font-semibold text-ink-900">Location</h2>
            <p className="text-sm text-ink-600">
              {settings.address || 'Tap for Google Maps directions'}
            </p>
          </a>
        </div>
      </div>

      {/* Contact Form + Embedded Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <div className="lg:col-span-6 rounded-card bg-cream-100/60 border border-gold-500/30 p-6 sm:p-8 shadow-warm space-y-5">
          <div>
            <h2 className="font-heading text-2xl font-bold text-maroon-700">
              Send Us a Message
            </h2>
            <p className="text-sm text-ink-600 mt-1">
              Questions about bulk family packs, custom recipes, or delivery? Write to us below.
            </p>
          </div>

          {submittedSuccess && (
            <div
              role="status"
              className="rounded-btn bg-leaf-700/10 border border-leaf-700/30 p-4 flex items-start gap-3 text-sm text-leaf-700 font-medium"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{submittedSuccess}</span>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3.5 text-sm text-nonveg-600 font-medium"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Honeypot anti-spam trap (hidden from real users) */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              {...register('website')}
              className="hidden"
            />

            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-ink-900 mb-1">
                Your Name *
              </label>
              <input
                id="contact-name"
                type="text"
                {...register('name')}
                placeholder="Enter your name"
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
              />
              {errors.name && (
                <p className="text-xs text-nonveg-600 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-mobile"
                  className="block text-sm font-medium text-ink-900 mb-1"
                >
                  Mobile Number *
                </label>
                <input
                  id="contact-mobile"
                  type="tel"
                  inputMode="numeric"
                  {...register('mobile')}
                  placeholder="10-digit mobile"
                  className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                />
                {errors.mobile && (
                  <p className="text-xs text-nonveg-600 mt-1">{errors.mobile.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-sm font-medium text-ink-900 mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
                />
                {errors.email && (
                  <p className="text-xs text-nonveg-600 mt-1">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-sm font-medium text-ink-900 mb-1"
              >
                Message *
              </label>
              <textarea
                id="contact-message"
                rows={4}
                {...register('message')}
                placeholder="Tell us how we can help..."
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
              />
              {errors.message && (
                <p className="text-xs text-nonveg-600 mt-1">{errors.message.message}</p>
              )}
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth isLoading={submitting}>
              <Send className="w-4 h-4" />
              Send Enquiry
            </Button>
          </form>
        </div>

        {/* Map Embed */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-card overflow-hidden border border-gold-500/35 shadow-warm bg-cream-100 aspect-[4/3]">
            <iframe
              title="Sri Arshith Andhra Pickles Location Map"
              src={embedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full border-0"
              allowFullScreen
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1"
            >
              <Button variant="primary" fullWidth>
                <Navigation className="w-4 h-4" />
                Get Directions
              </Button>
            </a>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1"
            >
              <Button variant="secondary" fullWidth>
                <ExternalLink className="w-4 h-4" />
                Open in Google Maps
              </Button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
