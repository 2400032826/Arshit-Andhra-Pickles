import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Order, OrderStatus } from '../models/Order';
import { Customer } from '../models/Customer';
import { ContactMessage } from '../models/ContactMessage';
import { Product } from '../models/Product';
import { AuthenticatedRequest, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import { buildAdminCustomerWhatsAppUrl } from '../utils/whatsapp';

const router = Router();
router.use(requireAdmin);

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Dispatch',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

// GET /api/admin/dashboard?days=30
router.get('/dashboard', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const daysParam = Number(req.query.days);
    const days = [7, 30, 90].includes(daysParam) ? daysParam : 30;

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startRange = new Date(now);
    startRange.setDate(startRange.getDate() - (days - 1));
    startRange.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      todaysOrders,
      pendingOrders,
      confirmedOrders,
      totalProducts,
      activeProducts,
      salesAgg,
      timeseriesAgg,
      recentOrders,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: startOfToday } }),
      Order.countDocuments({ status: 'Pending' }),
      Order.countDocuments({ status: 'Confirmed' }),
      Product.countDocuments(),
      Product.countDocuments({ active: true }),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, totalSales: { $sum: '$grandTotal' } } },
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: startRange },
            status: { $ne: 'Cancelled' },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' },
            },
            orders: { $sum: 1 },
            revenue: { $sum: '$grandTotal' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.find().sort({ createdAt: -1 }).limit(6).lean(),
    ]);

    const totalSales = salesAgg[0]?.totalSales || 0;

    // Fill missing days so chart has continuous timeline
    const seriesMap = new Map<string, { orders: number; revenue: number }>(
      timeseriesAgg.map((entry: { _id: string; orders: number; revenue: number }) => [
        entry._id,
        { orders: entry.orders, revenue: entry.revenue },
      ])
    );

    const chartData: Array<{ date: string; orders: number; revenue: number }> = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(startRange);
      d.setDate(startRange.getDate() + i);
      const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
      const key = ist.toISOString().slice(0, 10);
      const point = seriesMap.get(key) || { orders: 0, revenue: 0 };
      chartData.push({
        date: key,
        orders: point.orders,
        revenue: point.revenue,
      });
    }

    res.json({
      kpis: {
        totalOrders,
        todaysOrders,
        pendingOrders,
        confirmedOrders,
        totalProducts,
        activeProducts,
        totalSales,
      },
      chartData,
      recentOrders,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/orders
router.get('/orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      tab = 'All',
      search,
      fromDate,
      toDate,
      page = '1',
      limit = '20',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = {};

    if (tab && tab !== 'All') {
      if (tab === 'New') {
        const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
        filter.createdAt = { $gte: last24h };
        filter.status = 'Pending';
      } else if (tab === 'Dispatched') {
        filter.status = { $in: ['Ready for Dispatch', 'Shipped', 'Out for Delivery'] };
      } else if (ORDER_STATUSES.includes(tab as OrderStatus)) {
        filter.status = tab;
      }
    }

    if (search?.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { orderNumber: { $regex: escaped, $options: 'i' } },
        { 'customer.fullName': { $regex: escaped, $options: 'i' } },
        { 'customer.mobile': { $regex: escaped, $options: 'i' } },
      ];
    }

    if (fromDate || toDate) {
      const createdRange: Record<string, Date> = {};
      if (fromDate) createdRange.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        createdRange.$lte = end;
      }
      filter.createdAt = createdRange;
    }

    const pageNum = Math.max(1, parseInt(page || '1', 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit || '20', 10) || 20));

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      orders,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/orders/:id
router.get('/orders/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found.');

    res.json({
      order,
      whatsappLinks: {
        chatUrl: buildAdminCustomerWhatsAppUrl(order.customer.mobile, order, false),
        statusUpdateUrl: buildAdminCustomerWhatsAppUrl(order.customer.mobile, order, true),
      },
    });
  } catch (err) {
    next(err);
  }
});

const statusUpdateSchema = z.object({
  status: z.enum([
    'Pending',
    'Confirmed',
    'Preparing',
    'Ready for Dispatch',
    'Shipped',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
  ]),
  note: z.string().trim().max(300).optional(),
  expectedDeliveryDate: z.string().trim().nullable().optional(),
});

// PATCH /api/admin/orders/:id/status
router.patch(
  '/orders/:id/status',
  validateBody(statusUpdateSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const order = await Order.findById(req.params.id);
      if (!order) throw new HttpError(404, 'Order not found.');

      const { status, note, expectedDeliveryDate } = req.body;
      order.status = status;
      order.statusHistory.push({
        status,
        timestamp: new Date(),
        note: note || `Status updated to ${status}`,
        updatedBy: req.admin?.name || 'Admin',
      });

      if (expectedDeliveryDate !== undefined) {
        if (!expectedDeliveryDate) {
          order.expectedDeliveryDate = undefined;
        } else {
          const parsed = new Date(expectedDeliveryDate);
          if (Number.isNaN(parsed.getTime())) {
            throw new HttpError(400, 'Invalid expected delivery date.');
          }
          order.expectedDeliveryDate = parsed;
        }
      }

      await order.save();
      res.json({
        order,
        whatsappLinks: {
          chatUrl: buildAdminCustomerWhatsAppUrl(order.customer.mobile, order, false),
          statusUpdateUrl: buildAdminCustomerWhatsAppUrl(order.customer.mobile, order, true),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const notesUpdateSchema = z.object({
  internalNotes: z.string().max(2000),
});

// PATCH /api/admin/orders/:id/notes
router.patch(
  '/orders/:id/notes',
  validateBody(notesUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await Order.findByIdAndUpdate(
        req.params.id,
        { internalNotes: req.body.internalNotes },
        { new: true }
      );
      if (!order) throw new HttpError(404, 'Order not found.');
      res.json({ order });
    } catch (err) {
      next(err);
    }
  }
);

const paymentUpdateSchema = z.object({
  paymentStatus: z.enum(['Pending', 'Awaiting Verification', 'Verified', 'Not Applicable']),
});

// PATCH /api/admin/orders/:id/payment
router.patch(
  '/orders/:id/payment',
  validateBody(paymentUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await Order.findByIdAndUpdate(
        req.params.id,
        { paymentStatus: req.body.paymentStatus },
        { new: true }
      );
      if (!order) throw new HttpError(404, 'Order not found.');
      res.json({ order });
    } catch (err) {
      next(err);
    }
  }
);

const deliveryEstimateSchema = z.object({
  expectedDeliveryDate: z.string().trim().nullable(),
});

// PATCH /api/admin/orders/:id/delivery-estimate
router.patch(
  '/orders/:id/delivery-estimate',
  validateBody(deliveryEstimateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawDate = req.body.expectedDeliveryDate;
      let nextDate: Date | undefined;
      if (rawDate) {
        const parsed = new Date(rawDate);
        if (Number.isNaN(parsed.getTime())) {
          throw new HttpError(400, 'Invalid expected delivery date.');
        }
        nextDate = parsed;
      }

      const order = await Order.findByIdAndUpdate(
        req.params.id,
        nextDate ? { $set: { expectedDeliveryDate: nextDate } } : { $unset: { expectedDeliveryDate: 1 } },
        { new: true }
      );
      if (!order) throw new HttpError(404, 'Order not found.');
      res.json({ order });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/customers
router.get('/customers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter: Record<string, unknown> = {};
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { email: { $regex: escaped, $options: 'i' } },
        { name: { $regex: escaped, $options: 'i' } },
        { mobile: { $regex: escaped, $options: 'i' } },
      ];
    }

    const customers = await Customer.find(filter).sort({ createdAt: -1 }).lean();
    const customerIds = customers.map((c) => c._id);

    const orderStats = await Order.aggregate([
      { $match: { customerId: { $in: customerIds } } },
      {
        $group: {
          _id: '$customerId',
          orderCount: { $sum: 1 },
          totalSpent: {
            $sum: {
              $cond: [{ $ne: ['$status', 'Cancelled'] }, '$grandTotal', 0],
            },
          },
          lastOrderAt: { $max: '$createdAt' },
          orders: {
            $push: {
              _id: '$_id',
              orderNumber: '$orderNumber',
              grandTotal: '$grandTotal',
              status: '$status',
              createdAt: '$createdAt',
            },
          },
        },
      },
    ]);

    const statsMap = new Map(orderStats.map((s) => [s._id.toString(), s]));

    const result = customers.map((c) => {
      const st = statsMap.get(c._id.toString());
      return {
        ...c,
        orderCount: st?.orderCount || 0,
        totalSpent: st?.totalSpent || 0,
        lastOrderAt: st?.lastOrderAt || null,
        orders: (st?.orders || []).sort(
          (a: { createdAt: Date }, b: { createdAt: Date }) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
      };
    });

    res.json({ customers: result });
  } catch (err) {
    next(err);
  }
});

// ==================== CONTACT MESSAGES ====================

router.get('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const filter: Record<string, unknown> = {};
    if (['unread', 'read', 'replied'].includes(status)) {
      filter.status = status;
    }

    const [messages, unreadCount] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).lean(),
      ContactMessage.countDocuments({ status: 'unread' }),
    ]);

    res.json({ messages, unreadCount });
  } catch (err) {
    next(err);
  }
});

const msgStatusSchema = z.object({
  status: z.enum(['unread', 'read', 'replied']),
});

router.patch(
  '/messages/:id/status',
  validateBody(msgStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await ContactMessage.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status },
        { new: true }
      );
      if (!updated) throw new HttpError(404, 'Message not found.');
      res.json({ message: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/messages/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!deleted) throw new HttpError(404, 'Message not found.');
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/orders/:id/confirm-price
router.post(
  '/orders/:id/confirm-price',
  validateBody(
    z.object({
      productTotal: z.number().positive('Product total must be greater than zero'),
      deliveryCharge: z.number().min(0, 'Delivery charges cannot be negative').default(0),
      pricingNote: z.string().trim().max(500).optional().default(''),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = await Order.findById(req.params.id);
      if (!order) {
        throw new HttpError(404, 'Order not found.');
      }
      if (!order.hasUnconfirmedItems && order.status === 'Price Confirmed') {
        throw new HttpError(409, 'Quotation for this order is already confirmed.');
      }

      const { productTotal, deliveryCharge, pricingNote } = req.body as {
        productTotal: number;
        deliveryCharge: number;
        pricingNote?: string;
      };

      const now = new Date();
      const finalTotal = Math.round((productTotal + deliveryCharge) * 100) / 100;
      const adminEmail = (req as { admin?: { email?: string } }).admin?.email || 'admin';

      order.subtotal = productTotal;
      order.deliveryCharge = deliveryCharge;
      order.grandTotal = finalTotal;
      order.hasUnconfirmedItems = false;
      order.status = 'Price Confirmed';
      order.priceConfirmedAt = now;
      order.priceConfirmedBy = adminEmail;
      order.pricingNote = pricingNote || '';
      order.statusHistory.push({
        status: 'Price Confirmed',
        timestamp: now,
        note: pricingNote
          ? `Price confirmed: Product ₹${productTotal} + Delivery ₹${deliveryCharge} = ₹${finalTotal}. ${pricingNote}`
          : `Price confirmed: Product ₹${productTotal} + Delivery ₹${deliveryCharge} = ₹${finalTotal}.`,
      });
      await order.save();

      res.json({ success: true, order });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
