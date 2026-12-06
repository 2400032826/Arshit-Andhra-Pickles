import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Admin } from '../models/Admin';
import {
  ADMIN_COOKIE_NAME,
  AuthenticatedRequest,
  requireAdmin,
  signAdminToken,
} from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';

const router = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

const loginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(6, 'Password is required'),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
});

router.post(
  '/login',
  loginLimiter,
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+passwordHash');

      if (!admin || !admin.active) {
        throw new HttpError(401, 'Invalid email or password.');
      }

      if (admin.lockUntil && new Date(admin.lockUntil).getTime() > Date.now()) {
        const minsLeft = Math.ceil(
          (new Date(admin.lockUntil).getTime() - Date.now()) / 60000
        );
        throw new HttpError(
          423,
          `Account temporarily locked after repeated failed attempts. Try again in ${minsLeft} minute(s).`
        );
      }

      const valid = await admin.comparePassword(password);
      if (!valid) {
        const nextFailed = (admin.failedLoginAttempts || 0) + 1;
        admin.failedLoginAttempts = nextFailed;
        if (nextFailed >= MAX_FAILED_ATTEMPTS) {
          admin.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        }
        await admin.save();

        if (nextFailed >= MAX_FAILED_ATTEMPTS) {
          throw new HttpError(
            423,
            'Too many failed login attempts. Account locked for 15 minutes.'
          );
        }
        throw new HttpError(401, 'Invalid email or password.');
      }

      admin.failedLoginAttempts = 0;
      admin.lockUntil = null;
      admin.lastLoginAt = new Date();
      await admin.save();

      const token = signAdminToken({
        sub: admin._id.toString(),
        email: admin.email,
        role: 'admin',
      });

      res.cookie(ADMIN_COOKIE_NAME, token, {
        httpOnly: true,
        secure: env.isProd,
        sameSite: env.isProd ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/',
      });

      res.json({
        success: true,
        token,
        admin: {
          id: admin._id.toString(),
          email: admin.email,
          name: admin.name,
          role: admin.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
});

router.get('/me', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  res.json({ success: true, admin: req.admin });
});

export default router;
