import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { Customer } from '../models/Customer';
import {
  CUSTOMER_COOKIE_NAME,
  CustomerAuthenticatedRequest,
  CustomerJwtPayload,
  extractCustomerToken,
  getCustomerCookieOptions,
  requireCustomer,
  signCustomerToken,
} from '../middleware/customerAuth';
import { validateBody } from '../middleware/validate';
import { requestCustomerOtp, verifyCustomerOtp } from '../services/otpService';
import {
  formatCustomerPayload,
  getAuthenticatedCustomerProfile,
  updateAuthenticatedCustomerProfile,
  updateProfileSchema,
} from '../services/customerProfileService';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';
import { normalizeIndianMobile } from '../utils/phone';

const router = Router();

const optionalNameSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().min(2, 'Full name must be at least 2 characters').max(100).optional()
);

const optionalMobileSchema = z.preprocess(
  (v) => {
    if (typeof v !== 'string' || v.trim() === '') return undefined;
    return normalizeIndianMobile(v);
  },
  z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (starting with 6-9)')
    .optional()
);

const requestOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(160),
  name: optionalNameSchema,
  mobile: optionalMobileSchema,
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(160),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  name: optionalNameSchema,
  mobile: optionalMobileSchema,
});

const otpIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification attempts from this network. Please wait 15 minutes.',
  },
});

// POST /api/auth/request-otp
router.post(
  '/request-otp',
  otpIpLimiter,
  validateBody(requestOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
      const mobile = req.body.mobile as string | undefined;

      if (mobile) {
        const conflict = await Customer.findOne({
          mobile,
          email: { $ne: normalizedEmail },
        }).lean();
        if (conflict) {
          throw new HttpError(
            409,
            'This mobile number is already registered with another email address.',
            [
              {
                field: 'mobile',
                message: 'This mobile number is already registered with another account.',
              },
            ]
          );
        }
      }

      const result = await requestCustomerOtp(normalizedEmail);
      res.json({
        success: true,
        message: 'A 6-digit verification code has been sent to your email address.',
        cooldownSeconds: result.cooldownSeconds,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/verify-otp
router.post(
  '/verify-otp',
  otpIpLimiter,
  validateBody(verifyOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const verifiedEmail = await verifyCustomerOtp(req.body.email, req.body.otp);
      const name = req.body.name as string | undefined;
      const mobile = req.body.mobile as string | undefined;

      if (mobile) {
        const conflict = await Customer.findOne({
          mobile,
          email: { $ne: verifiedEmail },
        }).lean();
        if (conflict) {
          throw new HttpError(
            409,
            'This mobile number is already registered with another account.',
            [
              {
                field: 'mobile',
                message: 'This mobile number is already registered with another account.',
              },
            ]
          );
        }
      }

      let customer = await Customer.findOne({ email: verifiedEmail });
      if (!customer) {
        customer = await Customer.create({
          email: verifiedEmail,
          ...(name ? { name } : {}),
          ...(mobile ? { mobile } : {}),
          sessionVersion: 1,
          lastLoginAt: new Date(),
        });
      } else {
        if (name) customer.name = name;
        if (mobile) customer.mobile = mobile;
        if (!customer.sessionVersion) customer.sessionVersion = 1;
        customer.lastLoginAt = new Date();
        await customer.save();
      }

      const token = signCustomerToken({
        sub: customer._id.toString(),
        email: customer.email,
        type: 'customer',
        sv: customer.sessionVersion ?? 1,
      });

      res.cookie(CUSTOMER_COOKIE_NAME, token, getCustomerCookieOptions(true));

      res.json({
        success: true,
        token,
        customer: formatCustomerPayload(customer),
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/logout (immediately invalidates server sessionVersion + clears cookie)
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const token = extractCustomerToken(req);
    if (token) {
      const decoded = jwt.verify(token, env.jwtSecret) as CustomerJwtPayload;
      if (decoded?.sub && decoded.type === 'customer') {
        await Customer.findByIdAndUpdate(decoded.sub, { $inc: { sessionVersion: 1 } });
      }
    }
  } catch {
    // Even if token is expired/invalid, always clear the cookie cleanly
  }

  res.clearCookie(CUSTOMER_COOKIE_NAME, getCustomerCookieOptions(false));
  res.json({ success: true, message: 'Signed out successfully.' });
});

// GET /api/auth/me (strict 401 when unauthenticated)
router.get('/me', requireCustomer, (req: CustomerAuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    customer: req.customer
      ? formatCustomerPayload({
          id: req.customer.id,
          email: req.customer.email,
          name: req.customer.name,
          mobile: req.customer.mobile,
          createdAt: req.customer.createdAt,
          lastLoginAt: req.customer.lastLoginAt,
        })
      : null,
  });
});

// GET /api/auth/session (200 soft check for browser bootstrap without 401 console error)
router.get('/session', async (req: Request, res: Response) => {
  try {
    const token = extractCustomerToken(req);
    if (!token) {
      res.json({ authenticated: false, customer: null });
      return;
    }
    const decoded = jwt.verify(token, env.jwtSecret) as CustomerJwtPayload;
    if (!decoded?.sub || decoded.type !== 'customer') {
      res.json({ authenticated: false, customer: null });
      return;
    }
    const customer = await Customer.findById(decoded.sub)
      .select('email name mobile sessionVersion createdAt lastLoginAt')
      .lean();
    if (!customer || decoded.sv !== (customer.sessionVersion ?? 1)) {
      res.json({ authenticated: false, customer: null });
      return;
    }
    res.json({
      authenticated: true,
      customer: formatCustomerPayload(customer),
    });
  } catch {
    res.json({ authenticated: false, customer: null });
  }
});

// Profile endpoints under /api/auth/profile
router.get(
  '/profile',
  requireCustomer,
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await getAuthenticatedCustomerProfile(req, res);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/profile',
  requireCustomer,
  validateBody(updateProfileSchema),
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await updateAuthenticatedCustomerProfile(req, res);
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/profile',
  requireCustomer,
  validateBody(updateProfileSchema),
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      await updateAuthenticatedCustomerProfile(req, res);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
