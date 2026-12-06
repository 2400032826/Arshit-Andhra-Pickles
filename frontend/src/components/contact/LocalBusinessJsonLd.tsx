import React, { useEffect } from 'react';
import { StoreSettingsPublic } from '../../types';

export const LocalBusinessJsonLd: React.FC<{ settings: StoreSettingsPublic }> = ({
  settings,
}) => {
  useEffect(() => {
    const lat = settings.latitude ?? 16.398106;
    const lng = settings.longitude ?? 77.362017;

    const schema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: settings.storeName,
      description: settings.tagline,
      url: typeof window !== 'undefined' ? window.location.origin : '',
      geo: {
        '@type': 'GeoCoordinates',
        latitude: lat,
        longitude: lng,
      },
      hasMap: `https://www.google.com/maps?q=${lat},${lng}`,
    };

    if (settings.contactPhone) {
      schema.telephone = `+91${settings.contactPhone.replace(/\D/g, '')}`;
    } else if (settings.whatsappNumber) {
      schema.telephone = `+91${settings.whatsappNumber.replace(/\D/g, '')}`;
    }

    if (settings.email) {
      schema.email = settings.email;
    }

    if (settings.address) {
      schema.address = {
        '@type': 'PostalAddress',
        streetAddress: settings.address,
        addressCountry: 'IN',
      };
    }

    if (settings.businessHours?.enabled) {
      schema.openingHours = `Mo-Su ${settings.businessHours.openTime || '09:00'}-${
        settings.businessHours.closeTime || '21:00'
      }`;
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'local-business-jsonld';
    script.text = JSON.stringify(schema);

    document.getElementById('local-business-jsonld')?.remove();
    document.head.appendChild(script);

    return () => {
      document.getElementById('local-business-jsonld')?.remove();
    };
  }, [settings]);

  return null;
};
