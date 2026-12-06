import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { Admin } from '../models/Admin';

export const ADMIN_COOKIE_NAME = 'aap_admin_token';

export interface AdminJwtPayload {
  sub: string;
  email: string;
  role: 'admin';
}

export interface AuthenticatedRequest extends Request {
  admin?: {
    id: string;
    email: string;
    name: string;
    role: 'admin';
  };
}

export const extractAdminToken = (req: Request): string | undefined => {
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME];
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

export const signAdminToken = (payload: AdminJwtPayload): string => {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
};

export const requireAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractAdminToken(req);
    if (!token) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AdminJwtPayload;
    if (!decoded?.sub || decoded.role !== 'admin') {
      res.status(401).json({ message: 'Invalid authentication session.' });
      return;
    }

    const admin = await Admin.findById(decoded.sub).lean();
    if (!admin || !admin.active) {
      res.status(401).json({ message: 'Admin account is unavailable.' });
      return;
    }

    req.admin = {
      id: admin._id.toString(),
      email: admin.email,
      name: admin.name,
      role: 'admin',
    };
    next();
  } catch {
    res.status(401).json({ message: 'Session expired or invalid. Please log in again.' });
  }
};
