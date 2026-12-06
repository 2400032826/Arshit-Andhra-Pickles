export const normalizeIndianMobile = (raw: string): string => {
  let digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.trim();
};

export const isValidIndianMobile = (mobile: string): boolean => /^[6-9]\d{9}$/.test(mobile);
