import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, MessageCircle, ShieldCheck, Clock } from 'lucide-react';
import { useStorefront } from '../../context/StorefrontContext';
import { OrnamentalDivider } from '../ui/OrnamentalDivider';
import {
  buildGenericWhatsAppUrl,
  getDisplayLogoUrl,
  getStoreOpenStatus,
} from '../../lib/utils';

export const Footer: React.FC = () => {
  const { settings, categories } = useStorefront();
  const openStatus = getStoreOpenStatus(settings.businessHours);
  const lat = settings.latitude ?? 16.398106;
  const lng = settings.longitude ?? 77.362017;
  const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  const hasSocial =
    Boolean(settings.socialLinks?.instagram) ||
    Boolean(settings.socialLinks?.facebook) ||
    Boolean(settings.socialLinks?.youtube);

  return (
    <footer className="bg-maroon-900 text-cream-50 heritage-pattern border-t-2 border-gold-500/40 pb-20 md:pb-0">
      <div className="max-w-container mx-auto px-4 sm:px-6 py-14 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <img
                src={getDisplayLogoUrl(settings.logoUrl)}
                alt={`${settings.storeName} Logo`}
                width={120}
                height={80}
                loading="lazy"
                className="h-20 w-auto object-contain rounded-lg"
              />
            </Link>
            <p className="font-heading text-lg text-gold-300">{settings.tagline}</p>
            <p className="text-sm text-cream-100/80 leading-relaxed">
              Authentic homemade-style Andhra pickles crafted with traditional family recipes.
            </p>
            {openStatus.enabled && (
              <div className="inline-flex items-center gap-2 rounded-pill bg-cream-50/10 border border-gold-500/30 px-3 py-1.5 text-xs">
                <span
                  className={`w-2 h-2 rounded-full ${
                    openStatus.isOpen ? 'bg-veg-600' : 'bg-gold-300'
                  }`}
                />
                <span className="font-semibold text-cream-50">{openStatus.label}</span>
                <span className="text-cream-100/75">• {openStatus.scheduleText}</span>
              </div>
            )}
          </div>

          <div>
            <h3 className="font-heading text-lg font-semibold text-gold-300 mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm text-cream-100/85">
              <li>
                <Link to="/shop" className="hover:text-gold-300 transition-colors">
                  All Andhra Pickles
                </Link>
              </li>
              <li>
                <Link to="/my-orders" className="hover:text-gold-300 transition-colors">
                  My Orders
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-gold-300 transition-colors">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-gold-300 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-gold-300 transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-gold-300 transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-gold-300 transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading text-lg font-semibold text-gold-300 mb-4">
              Pickle Varieties
            </h3>
            <ul className="space-y-2.5 text-sm text-cream-100/85">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat._id}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="hover:text-gold-300 transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <h3 className="font-heading text-lg font-semibold text-gold-300">
              Reach Us
            </h3>
            <ul className="space-y-3 text-sm text-cream-100/85">
              {settings.contactPhone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <a
                    href={`tel:+91${settings.contactPhone.replace(/\D/g, '')}`}
                    className="hover:text-gold-300"
                  >
                    +91 {settings.contactPhone}
                  </a>
                </li>
              )}
              {settings.email && (
                <li className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <a
                    href={`mailto:${settings.email}?subject=${encodeURIComponent(
                      'Enquiry — Sri Arshith Andhra Pickles'
                    )}`}
                    className="hover:text-gold-300 break-all"
                  >
                    {settings.email}
                  </a>
                </li>
              )}
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-gold-300"
                >
                  {settings.address ? `${settings.address} (View on Map)` : 'View Store Location on Map'}
                </a>
              </li>
              {openStatus.enabled && (
                <li className="flex items-start gap-2.5 text-xs text-cream-100/75">
                  <Clock className="w-4 h-4 text-gold-500 shrink-0 mt-0.5" />
                  <span>{openStatus.scheduleText}</span>
                </li>
              )}
            </ul>

            <a
              href={buildGenericWhatsAppUrl(settings.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-btn bg-veg-600 hover:bg-leaf-700 text-cream-50 px-4 py-2.5 text-sm font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp: +91 {settings.whatsappNumber}
            </a>

            {hasSocial && (
              <div className="flex flex-wrap gap-3 pt-1 text-xs">
                {settings.socialLinks?.instagram && (
                  <a
                    href={settings.socialLinks.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gold-300 hover:underline"
                  >
                    Instagram
                  </a>
                )}
                {settings.socialLinks?.facebook && (
                  <a
                    href={settings.socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gold-300 hover:underline"
                  >
                    Facebook
                  </a>
                )}
                {settings.socialLinks?.youtube && (
                  <a
                    href={settings.socialLinks.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gold-300 hover:underline"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {settings.foodLicence?.url && (
          <div className="mt-8 rounded-card border border-gold-500/25 bg-maroon-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {settings.foodLicence.fileType === 'image' ? (
                <img
                  src={settings.foodLicence.url}
                  alt="Food Safety & Licence"
                  className="w-12 h-12 rounded-btn object-cover border border-gold-500/30 bg-white shrink-0"
                  loading="lazy"
                />
              ) : (
                <div className="w-12 h-12 rounded-btn border border-gold-500/30 bg-maroon-900 flex items-center justify-center text-gold-300 font-bold text-xs shrink-0">
                  PDF
                </div>
              )}
              <div className="min-w-0">
                <h4 className="font-serif text-sm font-semibold text-gold-300">
                  Food Safety &amp; Licence
                </h4>
                <p className="text-xs text-cream-100/80">
                  Official business &amp; food safety registration document.
                </p>
              </div>
            </div>
            <a
              href={settings.foodLicence.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-pill border border-gold-400/50 bg-gold-500/10 px-4 py-2 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 transition-colors shrink-0"
            >
              View Food Licence
            </a>
          </div>
        )}

        <OrnamentalDivider light className="my-8" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-cream-100/75">
          <p>
            © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {settings.paymentConfig.codEnabled && (
              <span className="inline-flex items-center gap-1 rounded-pill border border-gold-500/30 px-2.5 py-1">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-300" />
                Cash on Delivery
              </span>
            )}
            {settings.paymentConfig.upiEnabled && (
              <span className="inline-flex items-center gap-1 rounded-pill border border-gold-500/30 px-2.5 py-1">
                UPI Supported
              </span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
