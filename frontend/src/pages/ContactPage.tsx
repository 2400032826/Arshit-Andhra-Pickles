import React from 'react';
import { useStorefront } from '../context/StorefrontContext';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { FullContactExperience } from '../components/contact/StoreContactSection';
import { LocalBusinessJsonLd } from '../components/contact/LocalBusinessJsonLd';

export const ContactPage: React.FC = () => {
  const { settings } = useStorefront();

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-14">
      <LocalBusinessJsonLd settings={settings} />
      <Breadcrumbs items={[{ label: 'Contact Us' }]} />

      <div className="text-center max-w-2xl mx-auto mb-8">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
          Get in Touch With Us
        </h1>
        <OrnamentalDivider />
        <p className="text-sm sm:text-base text-ink-600">
          Reach us effortlessly via phone, WhatsApp, email, or visit our store location.
        </p>
      </div>

      <FullContactExperience />
    </div>
  );
};
