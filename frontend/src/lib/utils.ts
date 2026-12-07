export const formatINR = (amount: number): string => {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
};

export const calcDiscountPercent = (originalPrice: number, offerPrice: number): number => {
  if (!originalPrice || originalPrice <= offerPrice) return 0;
  return Math.round(((originalPrice - offerPrice) / originalPrice) * 100);
};

export const buildGenericWhatsAppUrl = (
  phone = '8884479045',
  text = 'Hello Sri Arshith Andhra Pickles! I would like to enquire about your homemade Andhra pickles.'
): string => {
  const digits = phone.replace(/\D/g, '');
  const formatted = digits.startsWith('91') && digits.length === 12 ? digits : `91${digits}`;
  return `https://wa.me/${formatted}?text=${encodeURIComponent(text)}`;
};

export const getDisplayLogoUrl = (logoUrl?: string): string => {
  if (
    !logoUrl ||
    logoUrl === '/images/brand-logo.png' ||
    logoUrl === '/images/brand-logo-sm.png' ||
    logoUrl === '/images/brand-logo.jpg'
  ) {
    return '/images/brand-logo.jpg?v=2';
  }
  return logoUrl;
};

export const optimizeImageUrl = (url?: string, width = 800): string => {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
};

export const buildCloudinarySrcSet = (url?: string): string | undefined => {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return undefined;
  }
  const widths = [320, 640, 960, 1280];
  return widths
    .map((w) => `${url.replace('/upload/', `/upload/f_auto,q_auto,w_${w}/`)} ${w}w`)
    .join(', ');
};

export const getBlurPlaceholderUrl = (url?: string): string | undefined => {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return undefined;
  }
  return url.replace('/upload/', '/upload/e_blur:800,q_20,w_40,f_auto/');
};

export const normalizeIndianMobile = (raw: string): string => {
  let digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.trim();
};

export const formatDateOnlyIST = (dateStr: string): string => {
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      dateStyle: 'medium',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return dateStr;
  }
};

export const formatDateIST = (dateStr: string): string => {
  try {
    return new Date(dateStr).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return dateStr;
  }
};

export const getStoreOpenStatus = (businessHours?: {
  enabled: boolean;
  daysLabel: string;
  openTime: string;
  closeTime: string;
  closedDays: number[];
}): { enabled: boolean; isOpen: boolean; label: string; scheduleText: string } => {
  if (!businessHours || !businessHours.enabled) {
    return { enabled: false, isOpen: false, label: '', scheduleText: '' };
  }

  const now = new Date();
  const istString = now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istNow = new Date(istString);
  const currentDay = istNow.getDay();
  const currentMinutes = istNow.getHours() * 60 + istNow.getMinutes();

  const [oh, om] = (businessHours.openTime || '09:00').split(':').map(Number);
  const [ch, cm] = (businessHours.closeTime || '21:00').split(':').map(Number);
  const openMins = (oh || 9) * 60 + (om || 0);
  const closeMins = (ch || 21) * 60 + (cm || 0);

  const isClosedDay = (businessHours.closedDays || []).includes(currentDay);
  const isOpen = !isClosedDay && currentMinutes >= openMins && currentMinutes < closeMins;

  const format12h = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${String(m || 0).padStart(2, '0')} ${period}`;
  };

  return {
    enabled: true,
    isOpen,
    label: isOpen ? 'Open now' : 'Closed',
    scheduleText: `${businessHours.daysLabel || 'Mon – Sun'} • ${format12h(
      businessHours.openTime || '09:00'
    )} – ${format12h(businessHours.closeTime || '21:00')} IST`,
  };
};
