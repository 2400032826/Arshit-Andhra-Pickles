import React, { useEffect } from 'react';
import { useStorefront } from '../context/StorefrontContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';

export const PrivacyPolicyPage: React.FC = () => {
  const { settings } = useStorefront();

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Privacy Policy | Sri Arshith Andhra Pickles';
    const canonical = document.querySelector('link[rel="canonical"]');
    const prevHref = canonical?.getAttribute('href') || 'https://arshit-andhra-pickles.vercel.app/';
    canonical?.setAttribute('href', 'https://arshit-andhra-pickles.vercel.app/privacy-policy');
    return () => {
      document.title = prevTitle;
      canonical?.setAttribute('href', prevHref);
    };
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <Breadcrumbs items={[{ label: 'Privacy Policy' }]} />
      <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700 mb-6">
        Privacy Policy
      </h1>
      <div className="rounded-card bg-cream-100/60 border border-maroon-700/10 p-6 sm:p-8 text-sm sm:text-base text-ink-900 leading-relaxed whitespace-pre-line">
        {settings.privacyPolicy ||
          'We collect only the customer name, mobile number, and delivery address needed to prepare and deliver your Sri Arshith Andhra Pickles orders.'}
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => {
  const { settings } = useStorefront();
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <Breadcrumbs items={[{ label: 'Terms & Conditions' }]} />
      <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700 mb-6">
        Terms &amp; Conditions
      </h1>
      <div className="rounded-card bg-cream-100/60 border border-maroon-700/10 p-6 sm:p-8 text-sm sm:text-base text-ink-900 leading-relaxed whitespace-pre-line">
        {settings.termsAndConditions ||
          'All homemade pickles are freshly prepared to order. Custom pickle requests require price confirmation before preparation.'}
      </div>
    </div>
  );
};
