import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { getOrCreateDefaultSettings } from '../services/pricingService';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { env } from '../config/env';
import { HttpError } from '../middleware/errorHandler';
import { detectFileKindFromBuffer } from '../utils/fileValidation';

const router = Router();
router.use(requireAdmin);

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_LICENCE_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(new HttpError(400, 'Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const licenceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_LICENCE_MIME_TYPES.includes(file.mimetype)) {
      cb(new HttpError(400, 'Only JPG, JPEG, PNG, or PDF files are allowed (max 5MB).'));
      return;
    }
    cb(null, true);
  },
});

const settingsSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().min(2).max(160),
  logoUrl: z.string().trim().optional().default('/images/brand-logo.jpg'),
  whatsappNumber: z.string().trim().regex(/^\d{10,12}$/, 'Enter 10 or 12 digit WhatsApp number'),
  contactPhone: z.string().trim().max(20).optional().default(''),
  email: z.string().trim().email().optional().or(z.literal('')).default(''),
  notificationEmail: z.string().trim().email().optional().or(z.literal('')).default(''),
  address: z.string().trim().max(300).optional().default(''),
  latitude: z.coerce.number().min(-90).max(90).optional().default(16.398106),
  longitude: z.coerce.number().min(-180).max(180).optional().default(77.362017),
  businessHours: z
    .object({
      enabled: z.boolean().default(true),
      daysLabel: z.string().trim().max(80).default('Mon – Sun'),
      openTime: z.string().trim().regex(/^\d{2}:\d{2}$/).default('09:00'),
      closeTime: z.string().trim().regex(/^\d{2}:\d{2}$/).default('21:00'),
      closedDays: z.array(z.number().int().min(0).max(6)).default([]),
    })
    .optional(),
  socialLinks: z
    .object({
      instagram: z.string().trim().max(200).optional().default(''),
      facebook: z.string().trim().max(200).optional().default(''),
      youtube: z.string().trim().max(200).optional().default(''),
    })
    .optional(),
  deliveryCharge: z.number().min(0),
  freeDeliveryThreshold: z.number().min(0),
  minimumOrderAmount: z.number().min(0),
  estimatedDeliveryDays: z.number().int().min(1).max(60).nullable().optional(),
  paymentConfig: z.object({
    codEnabled: z.boolean(),
    upiEnabled: z.boolean(),
    upiId: z.string().trim().max(120).optional().default(''),
    upiDisplayName: z.string().trim().max(120).optional().default('Sri Arshith Andhra Pickles'),
    upiInstructions: z.string().trim().max(400).optional().default(''),
  }),
  customPickleRequestEnabled: z.boolean(),
  customPickleDefaultPrice: z.number().min(0).nullable().optional(),
  heroTitle: z.string().trim().min(2).max(140),
  heroSubtitle: z.string().trim().max(300).optional().default(''),
  heroImageUrl: z.string().trim().optional().default(''),
  trustClaims: z.array(
    z.object({
      text: z.string().trim().min(2).max(80),
      enabled: z.boolean(),
    })
  ),
  whyChooseUs: z.array(
    z.object({
      title: z.string().trim().min(2).max(80),
      description: z.string().trim().min(2).max(260),
      icon: z.string().trim().default('sparkles'),
      enabled: z.boolean(),
    })
  ),
  banners: z.array(
    z.object({
      title: z.string().trim().min(2).max(120),
      subtitle: z.string().trim().max(260).optional().default(''),
      badgeText: z.string().trim().max(40).optional().default(''),
      ctaText: z.string().trim().max(40).default('Shop Now'),
      ctaLink: z.string().trim().max(200).default('/shop'),
      imageUrl: z.string().trim().optional().default(''),
      active: z.boolean(),
      displayOrder: z.number().int().default(0),
    })
  ),
  testimonials: z.array(
    z.object({
      customerName: z.string().trim().min(2).max(80),
      location: z.string().trim().max(80).optional().default(''),
      rating: z.number().int().min(1).max(5).default(5),
      comment: z.string().trim().min(5).max(500),
      active: z.boolean().default(true),
      createdAt: z.string().or(z.date()).optional(),
    })
  ),
  aboutStory: z.object({
    headline: z.string().trim().max(140).optional().default('Our Story'),
    body: z.string().trim().max(2000).optional().default(''),
    highlights: z.array(z.string().trim()).default([]),
    imageUrl: z.string().trim().optional().default(''),
  }),
  termsAndConditions: z.string().max(8000).optional().default(''),
  privacyPolicy: z.string().max(8000).optional().default(''),
});

// GET /api/admin/settings
router.get('/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getOrCreateDefaultSettings();
    res.json({
      settings,
      cloudinaryConfigured: isCloudinaryConfigured(),
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/settings
router.put(
  '/settings',
  validateBody(settingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await getOrCreateDefaultSettings();
      Object.assign(settings, req.body);
      await settings.save();
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/admin/uploads/signature (Server-side signed upload parameters for Cloudinary)
router.post('/uploads/signature', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!isCloudinaryConfigured()) {
      throw new HttpError(
        503,
        'Cloudinary is not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend .env.'
      );
    }

    const folder = req.body?.folder
      ? `${env.cloudinary.folder}/${String(req.body.folder).replace(/[^a-zA-Z0-9_-]/g, '')}`
      : env.cloudinary.folder;

    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = {
      timestamp,
      folder,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      env.cloudinary.apiSecret
    );

    res.json({
      signature,
      timestamp,
      folder,
      cloudName: env.cloudinary.cloudName,
      apiKey: env.cloudinary.apiKey,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/uploads/image (Server-side validated direct upload to Cloudinary)
router.post(
  '/uploads/image',
  upload.single('image'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'Please select an image file (JPG, PNG, or WebP, max 5MB).');
      }

      const detectedKind = detectFileKindFromBuffer(req.file.buffer);
      if (!detectedKind || !['jpeg', 'png', 'webp'].includes(detectedKind)) {
        throw new HttpError(400, 'Invalid image file content. Only genuine JPG, PNG, or WebP files are allowed.');
      }

      if (!isCloudinaryConfigured()) {
        throw new HttpError(
          503,
          'Cloudinary credentials are not configured in backend environment variables.'
        );
      }

      const folder = env.cloudinary.folder;
      const result = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder,
              resource_type: 'image',
              transformation: [{ quality: 'auto', fetch_format: 'auto' }],
            },
            (error, uploadResult) => {
              if (error || !uploadResult) {
                reject(error || new Error('Cloudinary upload failed'));
                return;
              }
              resolve({
                secure_url: uploadResult.secure_url,
                public_id: uploadResult.public_id,
              });
            }
          );
          stream.end(req.file!.buffer);
        }
      );

      res.status(201).json({
        url: result.secure_url,
        publicId: result.public_id,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/admin/uploads/licence (Upload or replace Business/FSSAI Licence: JPG, JPEG, PNG, PDF, max 5MB)
router.post(
  '/uploads/licence',
  licenceUpload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'Please select a licence file (JPG, JPEG, PNG, or PDF, max 5MB).');
      }

      const detectedKind = detectFileKindFromBuffer(req.file.buffer);
      if (!detectedKind || !['jpeg', 'png', 'pdf'].includes(detectedKind)) {
        throw new HttpError(
          400,
          'Invalid file content. Only genuine JPG, JPEG, PNG, or PDF documents are allowed.'
        );
      }

      if (!isCloudinaryConfigured()) {
        throw new HttpError(
          503,
          'Cloudinary credentials are not configured in backend environment variables.'
        );
      }

      const isPdf = detectedKind === 'pdf';
      const folder = `${env.cloudinary.folder}/licences`;
      const result = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder,
              resource_type: isPdf ? 'raw' : 'image',
              ...(isPdf ? {} : { transformation: [{ quality: 'auto', fetch_format: 'auto' }] }),
            },
            (error, uploadResult) => {
              if (
                error ||
                !uploadResult ||
                typeof uploadResult.secure_url !== 'string' ||
                !uploadResult.secure_url.startsWith('https://') ||
                typeof uploadResult.public_id !== 'string' ||
                !uploadResult.public_id
              ) {
                reject(error || new Error('Invalid Cloudinary upload response'));
                return;
              }
              resolve({
                secure_url: uploadResult.secure_url,
                public_id: uploadResult.public_id,
              });
            }
          );
          stream.end(req.file!.buffer);
        }
      );

      const settings = await getOrCreateDefaultSettings();
      if (settings.foodLicence?.publicId && settings.foodLicence.publicId !== result.public_id) {
        await cloudinary.uploader
          .destroy(settings.foodLicence.publicId, {
            resource_type: settings.foodLicence.fileType === 'pdf' ? 'raw' : 'image',
          })
          .catch(() => {});
      }

      const safeFileName = (req.file.originalname || 'food-licence').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
      settings.foodLicence = {
        url: result.secure_url,
        publicId: result.public_id,
        fileType: isPdf ? 'pdf' : 'image',
        mimeType: isPdf ? 'application/pdf' : detectedKind === 'png' ? 'image/png' : 'image/jpeg',
        fileName: safeFileName,
        uploadedAt: new Date(),
      };
      await settings.save();

      res.status(201).json({ foodLicence: settings.foodLicence });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/admin/uploads/licence
router.delete('/uploads/licence', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getOrCreateDefaultSettings();
    if (settings.foodLicence?.publicId && isCloudinaryConfigured()) {
      await cloudinary.uploader
        .destroy(settings.foodLicence.publicId, {
          resource_type: settings.foodLicence.fileType === 'pdf' ? 'raw' : 'image',
        })
        .catch(() => {});
    }
    settings.foodLicence = null;
    await settings.save();
    res.json({ foodLicence: null });
  } catch (err) {
    next(err);
  }
});

export default router;
