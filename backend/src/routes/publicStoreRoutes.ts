import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { CustomizationOption } from '../models/CustomizationOption';
import { ContactMessage } from '../models/ContactMessage';
import { getOrCreateDefaultSettings } from '../services/pricingService';
import { emailService } from '../services/emailService';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import { env } from '../config/env';

const router = Router();

const setPublicCache = (res: Response, seconds = 60, swr = 300) => {
  res.setHeader('Cache-Control', `public, max-age=${seconds}, stale-while-revalidate=${swr}`);
};

// GET /api/storefront/settings
router.get('/storefront/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const s = await getOrCreateDefaultSettings();
    const storeName =
      !s.storeName || /^arshit\s+andhra\s+pickles$/i.test(s.storeName.trim())
        ? 'Sri Arshith Andhra Pickles'
        : s.storeName;
    const logoUrl =
      !s.logoUrl ||
      s.logoUrl === '/images/brand-logo.png' ||
      s.logoUrl === '/images/brand-logo-sm.png'
        ? '/images/brand-logo.jpg'
        : s.logoUrl;
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.json({
      storeName,
      tagline: s.tagline,
      logoUrl,
      whatsappNumber: s.whatsappNumber,
      contactPhone: s.contactPhone,
      email: s.email,
      address: s.address,
      latitude: s.latitude ?? 16.398106,
      longitude: s.longitude ?? 77.362017,
      businessHours: s.businessHours || {
        enabled: true,
        daysLabel: 'Mon – Sun',
        openTime: '09:00',
        closeTime: '21:00',
        closedDays: [],
      },
      socialLinks: s.socialLinks || {},
      deliveryCharge: s.deliveryCharge,
      freeDeliveryThreshold: s.freeDeliveryThreshold,
      minimumOrderAmount: s.minimumOrderAmount,
      estimatedDeliveryDays: s.estimatedDeliveryDays ?? null,
      paymentConfig: {
        codEnabled: s.paymentConfig.codEnabled,
        upiEnabled: s.paymentConfig.upiEnabled,
        upiId: s.paymentConfig.upiEnabled ? s.paymentConfig.upiId : '',
        upiDisplayName: s.paymentConfig.upiDisplayName,
        upiInstructions: s.paymentConfig.upiInstructions,
      },
      customPickleRequestEnabled: s.customPickleRequestEnabled,
      customPickleDefaultPrice: s.customPickleDefaultPrice,
      heroTitle: s.heroTitle,
      heroSubtitle: s.heroSubtitle,
      heroImageUrl: s.heroImageUrl,
      trustClaims: s.trustClaims.filter((t) => t.enabled),
      whyChooseUs: s.whyChooseUs.filter((w) => w.enabled),
      banners: s.banners
        .filter((b) => b.active)
        .sort((a, b) => a.displayOrder - b.displayOrder),
      testimonials: s.testimonials.filter((t) => t.active),
      aboutStory: s.aboutStory,
      termsAndConditions: s.termsAndConditions,
      privacyPolicy: s.privacyPolicy,
      foodLicence: s.foodLicence?.url
        ? {
            url: s.foodLicence.url,
            fileType: s.foodLicence.fileType,
            uploadedAt: s.foodLicence.uploadedAt,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/categories
router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    setPublicCache(res, 60, 300);
    const categories = await Category.find({ active: true })
      .sort({ displayOrder: 1, name: 1 })
      .select('name slug description image iconName displayOrder active')
      .lean();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// GET /api/customizations/active
router.get('/customizations/active', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    setPublicCache(res, 60, 300);
    const options = await CustomizationOption.find({ enabled: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();
    res.json({ customizations: options });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/suggest?q=...
router.get('/products/suggest', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      res.json({ suggestions: [] });
      return;
    }
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = await Product.find({
      active: true,
      $or: [
        { name: { $regex: escaped, $options: 'i' } },
        { shortDescription: { $regex: escaped, $options: 'i' } },
        { ingredients: { $regex: escaped, $options: 'i' } },
      ],
    })
      .select('name slug foodType images packSizes')
      .limit(6)
      .lean();

    const suggestions = matches.map((m) => {
      const activePacks = (m.packSizes || []).filter((p) => p.active !== false);
      const minOffer = activePacks.length
        ? Math.min(...activePacks.map((p) => p.offerPrice))
        : 0;
      return {
        _id: m._id,
        name: m.name,
        slug: m.slug,
        foodType: m.foodType,
        imageUrl: m.images?.[0]?.url || '',
        fromPrice: minOffer,
      };
    });

    res.json({ suggestions });
  } catch (err) {
    next(err);
  }
});

// GET /api/products
router.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const {
      category,
      foodType,
      minPrice,
      maxPrice,
      hasOffer,
      search,
      bestSeller,
      featured,
      sort = 'popular',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const filter: Record<string, unknown> = { active: true };

    if (category && category !== 'all') {
      if (mongoose.Types.ObjectId.isValid(category)) {
        filter.category = new mongoose.Types.ObjectId(category);
      } else {
        const catDoc = await Category.findOne({ slug: category.toLowerCase(), active: true })
          .select('_id')
          .lean();
        if (!catDoc) {
          res.json({ products: [], pagination: { total: 0, page: 1, limit: 12, totalPages: 0 } });
          return;
        }
        filter.category = catDoc._id;
      }
    }

    if (foodType === 'VEG' || foodType === 'NON-VEG') {
      filter.foodType = foodType;
    }

    if (bestSeller === 'true') filter.bestSeller = true;
    if (featured === 'true') filter.featured = true;

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { shortDescription: { $regex: escaped, $options: 'i' } },
        { ingredients: { $regex: escaped, $options: 'i' } },
      ];
    }

    let products = await Product.find(filter)
      .populate('category', 'name slug')
      .select('-__v')
      .lean();

    const minP = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxP = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;

    if (minP !== null || maxP !== null || hasOffer === 'true') {
      products = products.filter((p) => {
        const activePacks = (p.packSizes || []).filter((pk) => pk.active !== false);
        if (activePacks.length === 0) return false;
        const lowestOffer = Math.min(...activePacks.map((pk) => pk.offerPrice));
        if (minP !== null && !Number.isNaN(minP) && lowestOffer < minP) return false;
        if (maxP !== null && !Number.isNaN(maxP) && lowestOffer > maxP) return false;
        if (hasOffer === 'true') {
          const anyDiscount = activePacks.some((pk) => pk.offerPrice < pk.originalPrice);
          if (!anyDiscount) return false;
        }
        return true;
      });
    }

    const getMinPrice = (p: (typeof products)[0]) => {
      const activePacks = (p.packSizes || []).filter((pk) => pk.active !== false);
      return activePacks.length ? Math.min(...activePacks.map((pk) => pk.offerPrice)) : 0;
    };
    const getMaxDiscountPct = (p: (typeof products)[0]) => {
      const activePacks = (p.packSizes || []).filter((pk) => pk.active !== false);
      if (!activePacks.length) return 0;
      return Math.max(
        ...activePacks.map((pk) =>
          pk.originalPrice > 0
            ? Math.round(((pk.originalPrice - pk.offerPrice) / pk.originalPrice) * 100)
            : 0
        )
      );
    };

    if (sort === 'price_asc') {
      products.sort((a, b) => getMinPrice(a) - getMinPrice(b));
    } else if (sort === 'price_desc') {
      products.sort((a, b) => getMinPrice(b) - getMinPrice(a));
    } else if (sort === 'discount') {
      products.sort((a, b) => getMaxDiscountPct(b) - getMaxDiscountPct(a));
    } else if (sort === 'newest') {
      products.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      products.sort((a, b) => {
        if (a.bestSeller !== b.bestSeller) return a.bestSeller ? -1 : 1;
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    const pageNum = Math.max(1, parseInt(page || '1', 10) || 1);
    const limitNum = Math.min(48, Math.max(1, parseInt(limit || '12', 10) || 12));
    const total = products.length;
    const totalPages = Math.ceil(total / limitNum);
    const paginated = products.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      products: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:slug
router.get('/products/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    const product = await Product.findOne({ slug: req.params.slug, active: true })
      .populate('category', 'name slug')
      .lean();

    if (!product) {
      throw new HttpError(404, 'Pickle product not found.');
    }

    const allCustomizations = await CustomizationOption.find({ enabled: true })
      .sort({ displayOrder: 1 })
      .lean();

    const categoryId =
      typeof product.category === 'object' && product.category !== null && '_id' in product.category
        ? (product.category as { _id: mongoose.Types.ObjectId })._id.toString()
        : String(product.category);

    const applicableCustomizations = allCustomizations.filter((opt) => {
      const noScope =
        (!opt.applicableProducts || opt.applicableProducts.length === 0) &&
        (!opt.applicableCategories || opt.applicableCategories.length === 0);
      if (noScope) return true;
      const matchProduct = opt.applicableProducts?.some(
        (id) => id.toString() === product._id.toString()
      );
      const matchCategory = opt.applicableCategories?.some((id) => id.toString() === categoryId);
      return Boolean(matchProduct || matchCategory);
    });

    const relatedProducts = await Product.find({
      active: true,
      _id: { $ne: product._id },
      $or: [{ category: categoryId }, { foodType: product.foodType }],
    })
      .populate('category', 'name slug')
      .sort({ bestSeller: -1, createdAt: -1 })
      .limit(4)
      .lean();

    res.json({
      product,
      customizations: applicableCustomizations,
      relatedProducts,
    });
  } catch (err) {
    next(err);
  }
});

// ==================== CONTACT FORM SUBMISSION ====================

const normalizeIndianMobile = (raw: string): string => {
  let digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  return digits.trim();
};

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  mobile: z.preprocess(
    (v) => normalizeIndianMobile(String(v || '')),
    z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  ),
  email: z.string().trim().email('Please enter a valid email address').max(160),
  message: z
    .string()
    .trim()
    .min(5, 'Please write a short message (at least 5 characters)')
    .max(2000),
  website: z.string().optional(), // Honeypot field — bots fill this; humans never see it
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many enquiries submitted. Please wait a few minutes or message us on WhatsApp.',
  },
});

router.post(
  '/contact',
  contactLimiter,
  validateBody(contactSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Honeypot spam trap: if filled, pretend success without saving
      if (req.body.website && req.body.website.trim().length > 0) {
        res.status(200).json({
          success: true,
          message: 'Thank you for reaching out! We will get back to you shortly.',
        });
        return;
      }

      const saved = await ContactMessage.create({
        name: req.body.name,
        mobile: req.body.mobile,
        email: req.body.email.toLowerCase(),
        message: req.body.message,
        status: 'unread',
      });

      const settings = await getOrCreateDefaultSettings();
      const targetEmail =
        settings.notificationEmail?.trim() ||
        settings.email?.trim() ||
        env.smtp.user;

      if (targetEmail && env.smtp.pass) {
        emailService
          .sendContactNotificationEmail({
            toEmail: targetEmail,
            name: saved.name,
            mobile: saved.mobile,
            email: saved.email,
            message: saved.message,
          })
          .catch(() => {
            // Non-blocking notification failure; message is safely stored in DB
          });
      }

      res.status(201).json({
        success: true,
        message: 'Thank you! Your message has been received and our team will respond soon.',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
