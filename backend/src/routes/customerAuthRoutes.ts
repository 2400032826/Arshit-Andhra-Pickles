import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { Customer } from '../models/Customer';
import {
  CUSTOMER_COOKIE_NAME,
  CustomerAuthenticatedRequest,
  CustomerJwtPayload,
  requireCustomer,
  signCustomerToken,
} from '../middleware/customerAuth';
import { validateBody } from '../middleware/validate';
import { requestCustomerOtp, verifyCustomerOtp } from '../services/otpService';
import { env } from '../config/env';

const router = Router();

const requestOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(160),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(160),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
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
      const result = await requestCustomerOtp(req.body.email);
      // Generic response — never reveals whether customer record already exists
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

      let customer = await Customer.findOne({ email: verifiedEmail });
      if (!customer) {
        customer = await Customer.create({
          email: verifiedEmail,
          lastLoginAt: new Date(),
        });
      } else {
        customer.lastLoginAt = new Date();
        await customer.save();
      }

      const token = signCustomerToken({
        sub: customer._id.toString(),
        email: customer.email,
        type: 'customer',
      });

      res.cookie(CUSTOMER_COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.isProd,
        sameSite: env.isProd ? 'none' : 'lax',
        maxAge: 14 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      res.json({
        success: true,
        customer: {
          id: customer._id.toString(),
          email: customer.email,
          name: customer.name || '',
          mobile: customer.mobile || '',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(CUSTOMER_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
  });
  res.json({ success: true, message: 'Signed out successfully.' });
});

// GET /api/auth/me (strict 401 when unauthenticated)
router.get('/me', requireCustomer, (req: CustomerAuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    customer: req.customer,
  });
});

// GET /api/auth/session (200 soft check for browser bootstrap without 401 console error)
router.get('/session', async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.[CUSTOMER_COOKIE_NAME];
    if (!token) {
      res.json({ authenticated: false, customer: null });
      return;
    }
    const decoded = jwt.verify(token, env.jwtSecret) as CustomerJwtPayload;
    if (!decoded?.sub || decoded.type !== 'customer') {
      res.json({ authenticated: false, customer: null });
      return;
    }
    const customer = await Customer.findById(decoded.sub).select('email name mobile').lean();
    if (!customer) {
      res.json({ authenticated: false, customer: null });
      return;
    }
    res.json({
      authenticated: true,
      customer: {
        id: customer._id.toString(),
        email: customer.email,
        name: customer.name || '',
        mobile: customer.mobile || '',
      },
    });
  } catch {
    res.json({ authenticated: false, customer: null });
  }
});

export default router;
