import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Customer } from '../models/Customer';

export const CUSTOMER_COOKIE_NAME = 'aap_customer_token';

export interface CustomerJwtPayload {
  sub: string;
  email: string;
  type: 'customer';
}

export interface CustomerAuthenticatedRequest extends Request {
  customer?: {
    id: string;
    email: string;
    name?: string;
    mobile?: string;
  };
}

export const signCustomerToken = (payload: CustomerJwtPayload): string => {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
};

export const requireCustomer = async (
  req: CustomerAuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.cookies?.[CUSTOMER_COOKIE_NAME];
    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Please verify your email with an OTP to continue.',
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

    req.customer = {
      id: customer._id.toString(),
      email: customer.email,
      name: customer.name,
      mobile: customer.mobile,
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Session expired. Please verify your email with an OTP.',
    });
  }
};
