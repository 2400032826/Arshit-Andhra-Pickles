import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Customer } from '../models/Customer';

export const CUSTOMER_COOKIE_NAME = 'aap_customer_token';
export const CUSTOMER_SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface CustomerJwtPayload {
  sub: string;
  email: string;
  type: 'customer';
  sv: number;
}

export interface CustomerAuthenticatedRequest extends Request {
  customer?: {
    id: string;
    email: string;
    name?: string;
    mobile?: string;
    sessionVersion: number;
    createdAt?: Date;
    lastLoginAt?: Date;
  };
}

export const extractCustomerToken = (req: Request): string | undefined => {
  const cookieToken = req.cookies?.[CUSTOMER_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return undefined;
};

export const signCustomerToken = (payload: CustomerJwtPayload): string => {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: '24h',
  });
};

export const getCustomerCookieOptions = (includeMaxAge = true) => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: (env.isProd ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
  ...(includeMaxAge ? { maxAge: CUSTOMER_SESSION_MAX_AGE_MS } : {}),
});

export const requireCustomer = async (
  req: CustomerAuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractCustomerToken(req);
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Please sign in with your verified email OTP to continue.',
      });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as CustomerJwtPayload;
    if (!decoded?.sub || decoded.type !== 'customer') {
      res.status(401).json({
        success: false,
        message: 'Your session is invalid. Please log in with email OTP again.',
      });
      return;
    }

    const customer = await Customer.findById(decoded.sub).lean();
    if (!customer) {
      res.status(401).json({
        success: false,
        message: 'Customer session expired. Please verify your email again.',
      });
      return;
    }

    const currentVersion = customer.sessionVersion ?? 1;
    if (decoded.sv !== currentVersion) {
      res.status(401).json({
        success: false,
        message: 'Your session has been signed out or expired. Please log in again.',
      });
      return;
    }

    req.customer = {
      id: customer._id.toString(),
      email: customer.email,
      name: customer.name,
      mobile: customer.mobile,
      sessionVersion: currentVersion,
      createdAt: customer.createdAt,
      lastLoginAt: customer.lastLoginAt,
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Session expired. Please verify your email with an OTP.',
    });
  }
};
