export const formatINR = (amount: number): string =>
  `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export const optimizeImageUrl = (url?: string, width = 800): string => {
  if (!url) return '';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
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
