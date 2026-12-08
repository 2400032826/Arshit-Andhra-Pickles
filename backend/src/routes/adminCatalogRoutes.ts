import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { CustomizationOption } from '../models/CustomizationOption';
import { requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { slugify } from '../utils/slugify';
import { HttpError } from '../middleware/errorHandler';

const router = Router();
router.use(requireAdmin);

// ==================== CATEGORIES ====================

const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(400).optional().default(''),
  image: z
    .object({
      url: z.string().trim().optional().default(''),
      publicId: z.string().trim().optional().default(''),
    })
    .optional(),
  iconName: z.string().trim().max(40).optional().default('jar'),
  displayOrder: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
});

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await Category.find().sort({ displayOrder: 1, name: 1 }).lean();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/categories',
  validateBody(categorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = slugify(req.body.slug || req.body.name);
      const exists = await Category.findOne({ slug });
      if (exists) {
        throw new HttpError(409, 'A category with this slug already exists.');
      }
      const category = await Category.create({
        ...req.body,
        slug,
      });
      res.status(201).json({ category });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/categories/:id',
  validateBody(categorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = slugify(req.body.slug || req.body.name);
      const duplicate = await Category.findOne({ slug, _id: { $ne: req.params.id } });
      if (duplicate) {
        throw new HttpError(409, 'Another category already uses this slug.');
      }
      const category = await Category.findByIdAndUpdate(
        req.params.id,
        { ...req.body, slug },
        { new: true, runValidators: true }
      );
      if (!category) throw new HttpError(404, 'Category not found.');
      res.json({ category });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/categories/:id/toggle', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) throw new HttpError(404, 'Category not found.');
    category.active = !category.active;
    await category.save();
    res.json({ category });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const linkedProducts = await Product.countDocuments({ category: req.params.id });
    if (linkedProducts > 0) {
      throw new HttpError(
        400,
        `Cannot delete category with ${linkedProducts} linked product(s). Reassign or delete them first, or deactivate the category instead.`
      );
    }
    const deleted = await Category.findByIdAndDelete(req.params.id);
    if (!deleted) throw new HttpError(404, 'Category not found.');
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    next(err);
  }
});

// ==================== PRODUCTS ====================

const packSizeSchema = z
  .object({
    label: z.string().trim().min(1).max(40),
    weightGrams: z.number().positive().optional(),
    originalPrice: z.number().min(0),
    offerPrice: z.number().min(0),
    isCustom: z.boolean().optional().default(false),
    active: z.boolean().optional().default(true),
  })
  .refine((p) => p.offerPrice <= p.originalPrice, {
    message: 'Offer price cannot exceed original price',
    path: ['offerPrice'],
  });

const productSchema = z.object({
  name: z.string().trim().min(2).max(140),
  slug: z.string().trim().optional(),
  category: z.string().min(1),
  foodType: z.enum(['VEG', 'NON-VEG']),
  shortDescription: z.string().trim().max(260).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  ingredients: z.array(z.string().trim()).optional().default([]),
  spiceLevel: z.enum(['Mild', 'Medium', 'Spicy']).default('Medium'),
  storageTips: z.string().trim().max(600).optional().default(''),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1),
        publicId: z.string().trim().optional(),
        alt: z.string().trim().optional(),
        isSample: z.boolean().optional().default(false),
      })
    )
    .optional()
    .default([]),
  packSizes: z.array(packSizeSchema).min(1, 'At least one pack size is required'),
  trackStock: z.boolean().optional().default(false),
  stockQuantity: z.number().int().min(0).optional().default(0),
  bestSeller: z.boolean().optional().default(false),
  featured: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
  isSample: z.boolean().optional().default(false),
});

router.get('/products', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { search, category, foodType, active } = req.query as Record<string, string | undefined>;
    const filter: Record<string, unknown> = {};
    if (category && category !== 'all') filter.category = category;
    if (foodType === 'VEG' || foodType === 'NON-VEG') filter.foodType = foodType;
    if (active === 'true') filter.active = true;
    if (active === 'false') filter.active = false;
    if (search?.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = { $regex: escaped, $options: 'i' };
    }

    const products = await Product.find(filter)
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name slug').lean();
    if (!product) throw new HttpError(404, 'Product not found.');
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/products',
  validateBody(productSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let slug = slugify(req.body.slug || req.body.name);
      const exists = await Product.findOne({ slug });
      if (exists) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
      }
      const product = await Product.create({
        ...req.body,
        slug,
      });
      res.status(201).json({ product });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/products/:id',
  validateBody(productSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = slugify(req.body.slug || req.body.name);
      const duplicate = await Product.findOne({ slug, _id: { $ne: req.params.id } });
      if (duplicate) {
        throw new HttpError(409, 'Another product already uses this slug.');
      }
      const product = await Product.findByIdAndUpdate(
        req.params.id,
        { ...req.body, slug },
        { new: true, runValidators: true }
      );
      if (!product) throw new HttpError(404, 'Product not found.');
      res.json({ product });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/products/:id/toggle', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found.');
    product.active = !product.active;
    await product.save();
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) throw new HttpError(404, 'Product not found.');
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    next(err);
  }
});

// ==================== CUSTOMIZATIONS ====================

const customizationSchema = z.object({
  key: z.string().trim().optional(),
  type: z.enum([
    'spice_level',
    'oil_preference',
    'extra_ingredients',
    'special_instructions',
    'notes',
    'single_select',
    'multi_select',
    'text',
  ]),
  label: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional().default(''),
  choices: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().trim().min(1).max(80),
        extraCharge: z.number().min(0).default(0),
        active: z.boolean().optional().default(true),
      })
    )
    .optional()
    .default([]),
  required: z.boolean().optional().default(false),
  extraCharge: z.number().min(0).optional().default(0),
  enabled: z.boolean().optional().default(true),
  applicableProducts: z.array(z.string()).optional().default([]),
  applicableCategories: z.array(z.string()).optional().default([]),
  displayOrder: z.number().int().optional().default(0),
});

router.get('/customizations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const customizations = await CustomizationOption.find()
      .sort({ displayOrder: 1, createdAt: 1 })
      .populate('applicableProducts', 'name')
      .populate('applicableCategories', 'name')
      .lean();
    res.json({ customizations });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/customizations',
  validateBody(customizationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let key = slugify(req.body.key || req.body.label);
      const exists = await CustomizationOption.findOne({ key });
      if (exists) key = `${key}-${Date.now().toString().slice(-4)}`;
      const option = await CustomizationOption.create({ ...req.body, key });
      res.status(201).json({ customization: option });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/customizations/:id',
  validateBody(customizationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = slugify(req.body.key || req.body.label);
      const duplicate = await CustomizationOption.findOne({ key, _id: { $ne: req.params.id } });
      if (duplicate) {
        throw new HttpError(409, 'Another customization option already uses this key.');
      }
      const option = await CustomizationOption.findByIdAndUpdate(
        req.params.id,
        { ...req.body, key },
        { new: true, runValidators: true }
      );
      if (!option) throw new HttpError(404, 'Customization option not found.');
      res.json({ customization: option });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/customizations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await CustomizationOption.findByIdAndDelete(req.params.id);
    if (!deleted) throw new HttpError(404, 'Customization option not found.');
    res.json({ message: 'Customization option deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
