import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';
import { Product } from '../models/Product';
import { getNextOrderNumber } from '../models/OrderSequence';
import { calculateCartFromDB, getOrCreateDefaultSettings } from '../services/pricingService';
import { buildOrderWhatsAppMessage, buildOrderWhatsAppUrl } from '../utils/whatsapp';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import {
  CustomerAuthenticatedRequest,
  requireCustomer,
} from '../middleware/customerAuth';
import { normalizeIndianMobile } from '../utils/phone';

const router = Router();

const optionalString = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().optional()
);

const cartItemSchema = z.object({
  isCustomRequest: z.boolean().optional().default(false),
  productId: optionalString,
  packSizeId: optionalString,
  packSizeLabel: optionalString,
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(100),
  selectedCustomizations: z
    .array(
      z.object({
        optionId: optionalString,
        selectedValues: z.array(z.string()).default([]),
      })
    )
    .optional()
    .default([]),
  customRequestDetails: z
    .object({
      customName: z.string().trim().min(2).max(140),
      preferredIngredients: z.string().trim().min(2).max(500),
      foodType: z.enum(['VEG', 'NON-VEG']),
      quantityOrWeight: z.string().trim().min(1).max(60),
      spiceLevel: z.enum(['Mild', 'Medium', 'Spicy']).default('Medium'),
      instructions: z.preprocess(
        (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
        z.string().trim().max(500).optional()
      ),
    })
    .nullable()
    .optional(),
});

const validateCartSchema = z.object({
  items: z.array(cartItemSchema).max(50),
});

const createOrderSchema = z.object({
  idempotencyKey: optionalString,
  customer: z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    mobile: z.preprocess(
      (v) => normalizeIndianMobile(String(v || '')),
      z
        .string()
        .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number (starting with 6-9)')
    ),
    addressLine: z
      .string()
      .trim()
      .min(5, 'Complete street/house address is required (min 5 characters)')
      .max(300),
    villageOrCity: z.string().trim().min(2, 'Village / City is required').max(100),
    district: z.string().trim().min(2, 'District is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    pinCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
    deliveryInstructions: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z.string().trim().max(400).optional()
    ),
  }),
  items: z.array(cartItemSchema).min(1, 'At least one item is required').max(50),
  paymentMethod: z.enum(['COD', 'UPI']),
  upiReference: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(100).optional()
  ),
});

const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(5, 'Enter a valid Order Number').max(40),
  mobile: z.preprocess(
    (v) => normalizeIndianMobile(String(v || '')),
    z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile number required')
  ),
});

const orderCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many order attempts. Please wait a few minutes and try again.',
  },
});

const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many tracking requests. Please try again after 15 minutes.',
  },
});

// POST /api/cart/validate
router.post(
  '/cart/validate',
  validateBody(validateCartSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await calculateCartFromDB(req.body.items, { checkStock: true });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/orders (requires verified customer email OTP session)
router.post(
  '/orders',
  orderCreateLimiter,
  requireCustomer,
  validateBody(createOrderSchema),
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const headerKey = req.header('x-idempotency-key')?.trim();
      const idempotencyKey = headerKey || req.body.idempotencyKey;

      if (!idempotencyKey || idempotencyKey.length < 8) {
        throw new HttpError(400, 'Missing checkout idempotency key. Please refresh and retry.', [
          { field: 'idempotencyKey', message: 'Idempotency key is required' },
        ]);
      }

      const { customer, items, paymentMethod, upiReference } = req.body;
      const settings = await getOrCreateDefaultSettings();

      // Check idempotency key to prevent duplicate order submission
      const existingOrder = await Order.findOne({ idempotencyKey });
      if (existingOrder) {
        if (existingOrder.customerId.toString() !== req.customer!.id) {
          throw new HttpError(409, 'This checkout key belongs to a different session.');
        }
        const whatsappUrl = buildOrderWhatsAppUrl(settings.whatsappNumber, existingOrder);
        const whatsappMessage = buildOrderWhatsAppMessage(existingOrder);
        res.status(200).json({
          success: true,
          order: existingOrder,
          whatsappUrl,
          whatsappMessage,
          deduplicated: true,
        });
        return;
      }

      if (paymentMethod === 'COD' && !settings.paymentConfig.codEnabled) {
        throw new HttpError(400, 'Cash on Delivery is currently unavailable.', [
          { field: 'paymentMethod', message: 'Cash on Delivery is disabled' },
        ]);
      }
      if (paymentMethod === 'UPI') {
        if (!settings.paymentConfig.upiEnabled || !settings.paymentConfig.upiId) {
          throw new HttpError(400, 'UPI payment is currently not configured.', [
            { field: 'paymentMethod', message: 'UPI payment is unavailable' },
          ]);
        }
      }

      // Recalculate ALL prices & totals strictly from MongoDB
      const calculated = await calculateCartFromDB(items, { checkStock: true });
      if (calculated.errors.length > 0) {
        throw new HttpError(
          400,
          calculated.errors[0],
          calculated.errors.map((msg) => ({ field: 'items', message: msg }))
        );
      }
      if (calculated.items.length === 0) {
        throw new HttpError(400, 'No valid items in your order.', [
          { field: 'items', message: 'Cart has no valid items' },
        ]);
      }

      if (
        settings.minimumOrderAmount > 0 &&
        !calculated.hasUnconfirmedItems &&
        calculated.subtotal < settings.minimumOrderAmount
      ) {
        throw new HttpError(
          400,
          `Minimum order amount is ₹${settings.minimumOrderAmount}.`,
          [
            {
              field: 'items',
              message: `Minimum order amount is ₹${settings.minimumOrderAmount}`,
            },
          ]
        );
      }

      // Decrement tracked stock atomically where trackStock is enabled
      for (const item of calculated.items) {
        if (!item.isCustomRequest && item.product) {
          const prod = await Product.findById(item.product);
          if (prod && prod.trackStock) {
            const updated = await Product.findOneAndUpdate(
              { _id: prod._id, stockQuantity: { $gte: item.quantity } },
              { $inc: { stockQuantity: -item.quantity } },
              { new: true }
            );
            if (!updated) {
              throw new HttpError(
                400,
                `Insufficient stock for ${item.productName}. Please adjust quantity.`,
                [{ field: 'items', message: `Insufficient stock for ${item.productName}` }]
              );
            }
          }
        }
      }

      const orderNumber = await getNextOrderNumber();
      const paymentStatus = paymentMethod === 'UPI' ? 'Awaiting Verification' : 'Pending';

      // Verified email comes strictly from authenticated session
      const verifiedEmail = req.customer!.email;

      // Only compute expectedDeliveryDate if admin explicitly configured estimatedDeliveryDays
      const expectedDeliveryDate =
        typeof settings.estimatedDeliveryDays === 'number' && settings.estimatedDeliveryDays > 0
          ? new Date(Date.now() + settings.estimatedDeliveryDays * 24 * 60 * 60 * 1000)
          : undefined;

      const order = await Order.create({
        orderNumber,
        idempotencyKey,
        customerId: req.customer!.id,
        customer: {
          fullName: customer.fullName,
          mobile: customer.mobile,
          email: verifiedEmail,
          addressLine: customer.addressLine,
          villageOrCity: customer.villageOrCity,
          district: customer.district,
          state: customer.state,
          pinCode: customer.pinCode,
          deliveryInstructions: customer.deliveryInstructions,
        },
        items: calculated.items,
        subtotal: calculated.subtotal,
        discountTotal: calculated.discountTotal,
        deliveryCharge: calculated.deliveryCharge,
        grandTotal: calculated.grandTotal,
        hasUnconfirmedItems: calculated.hasUnconfirmedItems,
        paymentMethod,
        paymentStatus,
        upiReference: paymentMethod === 'UPI' ? upiReference : undefined,
        status: 'Pending',
        ...(expectedDeliveryDate ? { expectedDeliveryDate } : {}),
        statusHistory: [
          {
            status: 'Pending',
            timestamp: new Date(),
            note: 'Order placed online. Awaiting WhatsApp confirmation.',
            updatedBy: 'Customer',
          },
        ],
      });

      // Keep customer profile enriched without violating unique mobile constraint
      const existingMobileOwner = await Customer.findOne({
        mobile: customer.mobile,
        _id: { $ne: req.customer!.id },
      }).lean();
      await Customer.findByIdAndUpdate(req.customer!.id, {
        name: customer.fullName,
        ...(!existingMobileOwner ? { mobile: customer.mobile } : {}),
      });

      const whatsappUrl = buildOrderWhatsAppUrl(settings.whatsappNumber, order);
      const whatsappMessage = buildOrderWhatsAppMessage(order);

      res.status(201).json({
        success: true,
        order,
        whatsappUrl,
        whatsappMessage,
      });
    } catch (err) {
      next(err);
    }
  }
);

const enrichOrdersWithProductImages = async <
  T extends { items: Array<{ product?: unknown; imageUrl?: string }> },
>(
  orders: T[]
): Promise<T[]> => {
  const missingProductIds = new Set<string>();
  for (const ord of orders) {
    for (const item of ord.items) {
      if (!item.imageUrl && item.product) {
        missingProductIds.add(String(item.product));
      }
    }
  }

  if (missingProductIds.size === 0) return orders;

  const products = await Product.find({
    _id: { $in: Array.from(missingProductIds) },
  })
    .select('images')
    .lean();

  const imageMap = new Map(
    products.map((p) => [p._id.toString(), p.images?.[0]?.url || ''])
  );

  return orders.map((ord) => ({
    ...ord,
    items: ord.items.map((item) => ({
      ...item,
      imageUrl: item.imageUrl || (item.product ? imageMap.get(String(item.product)) : undefined),
    })),
  }));
};

// GET /api/orders/my (logged-in customer's own orders only)
router.get(
  '/orders/my',
  requireCustomer,
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const orders = await Order.find({ customerId: req.customer!.id })
        .sort({ createdAt: -1 })
        .lean();

      const settings = await getOrCreateDefaultSettings();
      const withImages = await enrichOrdersWithProductImages(orders);
      const enriched = withImages.map((ord) => ({
        ...ord,
        whatsappUrl: buildOrderWhatsAppUrl(settings.whatsappNumber, ord as never),
      }));

      res.json({
        success: true,
        orders: enriched,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/orders/my/:orderNumber (single order strictly owned by authenticated customer)
router.get(
  '/orders/my/:orderNumber',
  requireCustomer,
  async (req: CustomerAuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const normalizedNumber = String(req.params.orderNumber || '').trim().toUpperCase();
      const order = await Order.findOne({
        orderNumber: normalizedNumber,
        customerId: req.customer!.id,
      }).lean();

      if (!order) {
        throw new HttpError(404, 'Order not found.');
      }

      const settings = await getOrCreateDefaultSettings();
      const [withImages] = await enrichOrdersWithProductImages([order]);

      res.json({
        success: true,
        order: {
          ...withImages,
          whatsappUrl: buildOrderWhatsAppUrl(settings.whatsappNumber, withImages as never),
        },
        storeWhatsapp: settings.whatsappNumber,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/orders/track (guest tracking: both orderNumber + mobile must match)
router.post(
  '/orders/track',
  trackingLimiter,
  validateBody(trackOrderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedNumber = req.body.orderNumber.toUpperCase();
      const mobile = req.body.mobile;

      const order = await Order.findOne({
        orderNumber: normalizedNumber,
        'customer.mobile': mobile,
      })
        .select(
          'orderNumber status statusHistory expectedDeliveryDate cancellationReason cancellationComment cancelledAt items subtotal discountTotal deliveryCharge grandTotal hasUnconfirmedItems paymentMethod paymentStatus createdAt updatedAt customer.fullName customer.addressLine customer.villageOrCity customer.district customer.state customer.pinCode'
        )
        .lean();

      if (!order) {
        throw new HttpError(
          404,
          'No matching order found. Please verify your Order Number and 10-digit Mobile Number.'
        );
      }

      const settings = await getOrCreateDefaultSettings();
      const [withImages] = await enrichOrdersWithProductImages([order]);

      res.json({
        success: true,
        order: withImages,
        storeWhatsapp: settings.whatsappNumber,
      });
    } catch (err) {
      next(err);
    }
  }
);

const CANCELLABLE_STATUSES = new Set([
  'Pending',
  'Order Received',
  'Confirmed',
  'Awaiting Price Confirmation',
  'Price Confirmed',
]);
const ALLOWED_CANCEL_REASONS = [
  'Ordered by mistake',
  'Want to change items',
  'Incorrect delivery address',
  'Delivery taking too long',
  'Other',
] as const;

const cancelOrderSchema = z.object({
  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a valid 10-digit mobile number')
    .optional(),
  reason: z.enum(ALLOWED_CANCEL_REASONS, {
    errorMap: () => ({ message: 'Please select a valid cancellation reason.' }),
  }),
  comment: z.string().trim().max(500).optional().default(''),
});

// POST /api/orders/:orderNumber/cancel
router.post(
  '/orders/:orderNumber/cancel',
  requireCustomer,
  trackingLimiter,
  validateBody(cancelOrderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedNumber = String(req.params.orderNumber || '').trim().toUpperCase();
      const { mobile, reason, comment } = req.body as z.infer<typeof cancelOrderSchema>;

      const query: Record<string, unknown> = { orderNumber: normalizedNumber };
      const authCustomerId = (req as { customer?: { id?: string } }).customer?.id;
      if (mobile) {
        query['customer.mobile'] = mobile;
      } else if (authCustomerId) {
        query.customerId = authCustomerId;
      } else {
        throw new HttpError(400, 'Mobile number is required to cancel this order.');
      }

      const order = await Order.findOne(query);
      if (!order) {
        throw new HttpError(404, 'Order not found. Please verify your Order Number and Mobile Number.');
      }

      if (order.status === 'Cancelled') {
        throw new HttpError(409, 'This order is already cancelled.');
      }

      if (!CANCELLABLE_STATUSES.has(order.status)) {
        throw new HttpError(
          409,
          'Your order is now being prepared. Cancellation is no longer available. Please contact our store if you need assistance.'
        );
      }

      const now = new Date();
      order.previousStatus = order.status;
      if (authCustomerId) {
        order.cancelledByCustomerId = authCustomerId as unknown as typeof order.cancelledByCustomerId;
      }
      order.status = 'Cancelled';
      order.cancellationReason = reason;
      order.cancellationComment = comment || '';
      order.cancelledAt = now;
      order.statusHistory.push({
        status: 'Cancelled',
        timestamp: now,
        note: comment ? `Cancelled by customer: ${reason} — ${comment}` : `Cancelled by customer: ${reason}`,
      });
      await order.save();

      res.json({
        success: true,
        order: {
          orderNumber: order.orderNumber,
          status: order.status,
          cancellationReason: order.cancellationReason,
          cancellationComment: order.cancellationComment,
          cancelledAt: order.cancelledAt,
          statusHistory: order.statusHistory,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
