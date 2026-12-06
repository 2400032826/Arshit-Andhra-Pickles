import { Router, Response, NextFunction } from 'express';
import {
  CustomerAuthenticatedRequest,
  requireCustomer,
} from '../middleware/customerAuth';
import { validateBody } from '../middleware/validate';
import {
  getAuthenticatedCustomerProfile,
  updateAuthenticatedCustomerProfile,
  updateProfileSchema,
} from '../services/customerProfileService';

const router = Router();

// GET /api/customer/profile (and /customer/profile alias)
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

// PATCH /api/customer/profile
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

// PUT /api/customer/profile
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
