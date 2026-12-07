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
      </div>
    </div>
  );
};
