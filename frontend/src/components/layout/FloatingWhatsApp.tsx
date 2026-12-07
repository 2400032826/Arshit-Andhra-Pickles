import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useStorefront } from '../../context/StorefrontContext';
import { buildGenericWhatsAppUrl } from '../../lib/utils';

export const FloatingWhatsApp: React.FC = () => {
  const { settings } = useStorefront();
  const url = buildGenericWhatsAppUrl(
    settings.whatsappNumber,
    'Hello Sri Arshith Andhra Pickles! I would like to enquire about ordering homemade Andhra pickles.'
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Order or enquire on WhatsApp"
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 group flex items-center gap-2 rounded-full bg-veg-600 hover:bg-leaf-700 text-cream-50 px-4 py-3 shadow-warm-lg transition-all"
    >
      <span className="relative flex h-3 w-3">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-300 opacity-75" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-gold-500" />
      </span>
      <MessageCircle className="w-5 h-5" />
      <span className="hidden sm:inline text-sm font-semibold">WhatsApp Us</span>
    </a>
  );
};
