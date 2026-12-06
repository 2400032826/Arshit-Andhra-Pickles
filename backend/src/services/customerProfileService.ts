import { Response } from 'express';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { CustomerAuthenticatedRequest } from '../middleware/customerAuth';
import { HttpError } from '../middleware/errorHandler';
import { normalizeIndianMobile } from '../utils/phone';

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name is too long'),
  mobile: z.preprocess(
    (v) => normalizeIndianMobile(String(v || '')),
    z
      .string()
      .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (starting with 6-9)')
  ),
});

export const formatCustomerPayload = (customer: {
  _id?: { toString(): string } | string;
  id?: string;
  email: string;
  name?: string;
  mobile?: string;
  createdAt?: Date;
  lastLoginAt?: Date;
}) => ({
  id: customer.id || customer._id?.toString() || '',
  email: customer.email,
  name: customer.name || '',
  mobile: customer.mobile || '',
  createdAt: customer.createdAt ? new Date(customer.createdAt).toISOString() : undefined,
  lastLoginAt: customer.lastLoginAt ? new Date(customer.lastLoginAt).toISOString() : undefined,
});

export const getAuthenticatedCustomerProfile = async (
  req: CustomerAuthenticatedRequest,
  res: Response
): Promise<void> => {
  const customer = await Customer.findById(req.customer!.id)
    .select('email name mobile createdAt lastLoginAt')
    .lean();
  if (!customer) {
    throw new HttpError(404, 'Customer account not found.');
  }
  res.json({
    success: true,
    customer: formatCustomerPayload(customer),
  });
};

export const updateAuthenticatedCustomerProfile = async (
  req: CustomerAuthenticatedRequest,
  res: Response
): Promise<void> => {
  const { name, mobile } = req.body as z.infer<typeof updateProfileSchema>;

  const existingWithMobile = await Customer.findOne({
    mobile,
    _id: { $ne: req.customer!.id },
  }).lean();

  if (existingWithMobile) {
    throw new HttpError(
      409,
      'This mobile number is already registered with another account.',
      [{ field: 'mobile', message: 'This mobile number is already registered with another account.' }]
    );
  }

  const updated = await Customer.findByIdAndUpdate(
    req.customer!.id,
    { $set: { name, mobile } },
    { new: true, runValidators: true }
  )
    .select('email name mobile createdAt lastLoginAt')
    .lean();

  if (!updated) {
    throw new HttpError(404, 'Customer account not found.');
  }

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    customer: formatCustomerPayload(updated),
  });
};
