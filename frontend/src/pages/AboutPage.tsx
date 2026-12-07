import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { useStorefront } from '../context/StorefrontContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { Button } from '../components/ui/Button';
import { buildGenericWhatsAppUrl, optimizeImageUrl } from '../lib/utils';

export const AboutPage: React.FC = () => {
  const { settings } = useStorefront();

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-14 space-y-12">
      <Breadcrumbs items={[{ label: 'About Us' }]} />

      <div className="text-center max-w-3xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-widest text-maroon-700">
          {settings.storeName}
        </span>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold text-maroon-700 mt-2">
          {settings.aboutStory.headline || 'About Us'}
        </h1>
        <OrnamentalDivider />
        <p className="text-base sm:text-lg text-ink-600 italic">{settings.tagline}</p>
      </div>

      <div
        className={`grid grid-cols-1 ${
          settings.aboutStory.imageUrl ? 'lg:grid-cols-2 gap-10 items-center' : 'max-w-3xl mx-auto'
        }`}
      >
        {settings.aboutStory.imageUrl && (
          <div className="rounded-card overflow-hidden border border-gold-500/30 shadow-warm-lg aspect-[4/3]">
            <img
              src={optimizeImageUrl(settings.aboutStory.imageUrl, 1000)}
              alt="Traditional Andhra Pickles Kitchen"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="space-y-5">
          <p className="text-base text-ink-900 leading-relaxed whitespace-pre-line">
            {settings.aboutStory.body ||
              'Sri Arshith Andhra Pickles brings authentic homemade-style Andhra pickles crafted with traditional recipes directly to your table.'}
          </p>

          {settings.aboutStory.highlights?.length > 0 && (
            <ul className="space-y-3 pt-2">
              {settings.aboutStory.highlights.map((h, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 text-sm sm:text-base font-medium text-ink-900"
                >
                  <CheckCircle2 className="w-5 h-5 text-leaf-700 shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-3 pt-3">
            <Link to="/shop">
              <Button variant="primary">Explore Our Pickles</Button>
            </Link>
            <a
              href={buildGenericWhatsAppUrl(settings.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="secondary">
                <MessageCircle className="w-4 h-4" />
                Talk to Us on WhatsApp
              </Button>
            </a>
          </div>
        </div>

        {settings.foodLicence?.url && (
          <div className="mt-8 bg-white rounded-card border border-maroon-700/10 shadow-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              {settings.foodLicence.fileType === 'image' ? (
                <img
                  src={settings.foodLicence.url}
                  alt="Food Safety & Licence Certificate"
                  className="w-20 h-20 rounded-btn object-cover border border-maroon-700/15 bg-cream-50 shrink-0"
                  loading="lazy"
                />
              ) : (
                <div className="w-20 h-20 rounded-btn border border-maroon-700/15 bg-cream-50 flex items-center justify-center text-maroon-700 font-bold text-sm shrink-0">
                  PDF
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-bold text-maroon-800">
                  Food Safety &amp; Licence
                </h2>
                <p className="text-sm text-ink-600 mt-1">
                  We maintain transparent food safety and business compliance. View our official certificate below.
                </p>
              </div>
            </div>
            <a
              href={settings.foodLicence.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button variant="secondary">View Food Licence</Button>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
