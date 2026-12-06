import dotenv from 'dotenv';

dotenv.config();

export const normalizeOrigin = (origin: string): string =>
  origin.trim().replace(/\/+$/, '');

export const parseOrigins = (raw?: string): string[] => {
  if (!raw) return [];
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
};

const clientUrl = normalizeOrigin(process.env.CLIENT_URL || 'http://localhost:5173');
const adminUrl = normalizeOrigin(process.env.ADMIN_URL || 'http://localhost:5174');
const extraOrigins = parseOrigins(process.env.CORS_ORIGINS);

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
  customerOrigins: Array.from(new Set([clientUrl, ...extraOrigins])),
  adminOrigins: Array.from(new Set([adminUrl, ...extraOrigins])),
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== 'false',
    user: process.env.SMTP_USER || 'chundurilaxminarayana0@gmail.com',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.MAIL_FROM_NAME || 'Arshit Andhra Pickles',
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
