import crypto from 'crypto';
import { env } from '../config/env';
import { OtpRequestLog, OtpToken } from '../models/OtpToken';
import { emailService } from './emailService';
import { HttpError } from '../middleware/errorHandler';

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_VERIFY_ATTEMPTS = 5;

const DISPOSABLE_OR_GARBAGE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'throwawaymail.com',
  'trashmail.com',
  'fakeinbox.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'example.invalid',
]);

export const normalizeAndValidateEmail = (rawEmail: string): string => {
  const email = String(rawEmail || '').trim().toLowerCase();
  const basicRegex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
  if (!basicRegex.test(email) || email.length > 160 || email.includes('..')) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  const [localPart, domain] = email.split('@');
  if (!localPart || !domain || localPart.length > 64) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  const tld = domain.split('.').pop() || '';
  if (tld.length < 2 || /^\d+$/.test(tld)) {
    throw new HttpError(400, 'Please enter a valid email domain.');
  }
  if (DISPOSABLE_OR_GARBAGE_DOMAINS.has(domain)) {
    throw new HttpError(400, 'Disposable email addresses are not supported. Please use a personal email.');
  }
  return email;
};

export const hashOtp = (email: string, otp: string): string => {
  return crypto
    .createHmac('sha256', env.otpHmacSecret)
    .update(`${email}:${otp}`)
    .digest('hex');
};

const constantTimeEqualHex = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

export const requestCustomerOtp = async (
  rawEmail: string
): Promise<{ cooldownSeconds: number }> => {
  const email = normalizeAndValidateEmail(rawEmail);

  // 1. Check 60s resend cooldown
  const latestToken = await OtpToken.findOne({ email }).sort({ createdAt: -1 }).lean();
  if (latestToken) {
    const elapsedMs = Date.now() - new Date(latestToken.createdAt).getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const remaining = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new HttpError(
        429,
        `Please wait ${remaining} seconds before requesting another verification code.`
      );
    }
  }

  // 2. Check max 5 OTP requests per email per hour
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentCount = await OtpRequestLog.countDocuments({
    email,
    createdAt: { $gte: oneHourAgo },
  });
  if (recentCount >= MAX_REQUESTS_PER_HOUR) {
    throw new HttpError(
      429,
      'Maximum verification code requests reached for this email. Please try again after 1 hour.'
    );
  }

  // 3. Generate cryptographically secure 6-digit OTP and store only HMAC hash
  const otp = crypto.randomInt(100000, 1000000).toString();
  const hash = hashOtp(email, otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  // Invalidate any previous active OTP for this email (single active OTP)
  await OtpToken.deleteMany({ email });

  const createdToken = await OtpToken.create({
    email,
    hash,
    expiresAt,
    attempts: 0,
    createdAt: new Date(),
  });

  try {
    await emailService.sendOtpEmail({ toEmail: email, otp });
  } catch (err) {
    // Clean up token if email delivery failed so user isn't stuck in cooldown
    await OtpToken.deleteOne({ _id: createdToken._id });
    const message =
      err instanceof Error && err.message.includes('not configured')
        ? err.message
        : 'Unable to send verification email right now. Please check your email address and try again.';
    throw new HttpError(503, message, undefined, 'EMAIL_SEND_FAILED');
  }

  await OtpRequestLog.create({
    email,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    createdAt: new Date(),
  });

  return { cooldownSeconds: 60 };
};

export const verifyCustomerOtp = async (
  rawEmail: string,
  rawOtp: string
): Promise<string> => {
  const email = normalizeAndValidateEmail(rawEmail);
  const otp = String(rawOtp || '').trim();

  if (!/^\d{6}$/.test(otp)) {
    throw new HttpError(400, 'Please enter the 6-digit verification code.');
  }

  const tokenDoc = await OtpToken.findOne({ email }).sort({ createdAt: -1 });
  if (!tokenDoc) {
    throw new HttpError(
      400,
      'Verification code is invalid or expired. Please request a new code.'
    );
  }

  if (new Date(tokenDoc.expiresAt).getTime() < Date.now()) {
    await OtpToken.deleteOne({ _id: tokenDoc._id });
    throw new HttpError(
      400,
      'Verification code has expired. Please request a new code.'
    );
  }

  const candidateHash = hashOtp(email, otp);
  const isMatch = constantTimeEqualHex(tokenDoc.hash, candidateHash);

  if (!isMatch) {
    const nextAttempts = tokenDoc.attempts + 1;
    if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
      await OtpToken.deleteOne({ _id: tokenDoc._id });
      throw new HttpError(
        400,
        'Too many incorrect attempts. This code has been invalidated—please request a new one.'
      );
    }
    tokenDoc.attempts = nextAttempts;
    await tokenDoc.save();
    const remaining = MAX_VERIFY_ATTEMPTS - nextAttempts;
    throw new HttpError(
      400,
      `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
    );
  }

  // Single-use: delete immediately on successful verification
  await OtpToken.deleteMany({ email });

  return email;
};
