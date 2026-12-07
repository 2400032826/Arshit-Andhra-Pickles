import dotenv from 'dotenv';

dotenv.config();

const LOCAL_CUSTOMER_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const LOCAL_ADMIN_ORIGINS = ['http://localhost:5174', 'http://127.0.0.1:5174'];
const PROD_CUSTOMER_ORIGINS = ['https://arshit-andhra-pickles.vercel.app'];
const PROD_ADMIN_ORIGINS = ['https://arshit-andhra-pickles-admin.vercel.app'];

export const CUSTOMER_PREVIEW_ORIGIN_PATTERN =
  /^https:\/\/arshit-andhra-pickles-(?!admin-)[a-z0-9-]+-2400032826s-projects\.vercel\.app$/i;
export const ADMIN_PREVIEW_ORIGIN_PATTERN =
  /^https:\/\/arshit-andhra-pickles-admin-[a-z0-9-]+-2400032826s-projects\.vercel\.app$/i;

export const isOriginAllowed = (
  normalizedOrigin: string,
  exactAllowlist: string[],
  previewPattern?: RegExp
): boolean => {
  if (exactAllowlist.includes(normalizedOrigin)) return true;
  if (previewPattern && previewPattern.test(normalizedOrigin)) return true;
  return false;
};

export const normalizeOrigin = (origin: string): string => {
  const cleaned = origin.trim().replace(/^['"]|['"]$/g, '').trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === '*') return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      return new URL(cleaned).origin;
    } catch {
      return cleaned;
    }
  }
  return cleaned;
};

export const parseOrigins = (raw?: string): string[] => {
  if (!raw) return [];
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
};

export const buildOriginLists = (
  rawClientUrl?: string,
  rawAdminUrl?: string,
  rawCorsOrigins?: string
) => {
  const clientUrls = parseOrigins(rawClientUrl);
  const adminUrls = parseOrigins(rawAdminUrl);
  const extraOrigins = parseOrigins(rawCorsOrigins);

  const clientUrl = clientUrls[0] || LOCAL_CUSTOMER_ORIGINS[0];
  const adminUrl = adminUrls[0] || LOCAL_ADMIN_ORIGINS[0];

  return {
    clientUrl,
    adminUrl,
    customerOrigins: Array.from(
      new Set([
        ...clientUrls,
        ...extraOrigins,
        ...PROD_CUSTOMER_ORIGINS,
        ...LOCAL_CUSTOMER_ORIGINS,
      ])
    ),
    adminOrigins: Array.from(
      new Set([
        ...adminUrls,
        ...extraOrigins,
        ...PROD_ADMIN_ORIGINS,
        ...LOCAL_ADMIN_ORIGINS,
      ])
    ),
  };
};

const { clientUrl, adminUrl, customerOrigins, adminOrigins } = buildOriginLists(
  process.env.CLIENT_URL,
  process.env.ADMIN_URL,
  process.env.CORS_ORIGINS
);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || '',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-for-vitest-only-32chars' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '14d',
  otpHmacSecret:
    process.env.OTP_HMAC_SECRET ||
    (process.env.NODE_ENV === 'test'
      ? 'test-otp-hmac-secret-key-vitest-32chars'
      : process.env.JWT_SECRET || ''),
  clientUrl,
  adminUrl,
  customerOrigins,
  adminOrigins,
  emailProvider: (process.env.EMAIL_PROVIDER || 'auto').trim().toLowerCase(),
  gmailScript: {
    url: (process.env.GMAIL_SCRIPT_URL || '').trim(),
    secret: process.env.GMAIL_SCRIPT_SECRET?.trim() || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== 'false',
    user: process.env.SMTP_USER || 'chundurilaxminarayana0@gmail.com',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.MAIL_FROM_NAME || 'Sri Arshith Andhra Pickles',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'arshit-andhra-pickles',
  },
  seedAdmin: {
    email: process.env.SEED_ADMIN_EMAIL || '',
    password: process.env.SEED_ADMIN_PASSWORD || '',
    name: process.env.SEED_ADMIN_NAME || 'Store Admin',
  },
};

export const validateRuntimeEnv = (): void => {
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error('JWT_SECRET environment variable must be set (minimum 16 characters).');
  }
  if (!env.otpHmacSecret || env.otpHmacSecret.length < 16) {
    throw new Error('OTP_HMAC_SECRET environment variable must be set (minimum 16 characters).');
  }
  if (!env.mongodbUri && !env.useInMemoryDb) {
    throw new Error(
      'MONGODB_URI must be set (or USE_IN_MEMORY_DB=true for ephemeral local testing).'
    );
  }
};
