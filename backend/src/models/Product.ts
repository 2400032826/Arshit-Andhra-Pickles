import mongoose, { Document, Schema, Types } from 'mongoose';

export type FoodType = 'VEG' | 'NON-VEG';
export type SpiceLevel = 'Mild' | 'Medium' | 'Spicy';

export interface IProductImage {
  url: string;
  publicId?: string;
  alt?: string;
  isSample?: boolean;
}

export interface IPackSize {
  _id?: Types.ObjectId;
  label: string;
  weightGrams?: number;
  originalPrice: number;
  offerPrice: number;
  isCustom?: boolean;
  active: boolean;
}

export interface IProduct extends Document {
  name: string;
  slug: string;
  category: Types.ObjectId;
  foodType: FoodType;
  shortDescription: string;
  description: string;
  ingredients: string[];
  spiceLevel: SpiceLevel;
  storageTips?: string;
  images: IProductImage[];
  packSizes: IPackSize[];
  trackStock: boolean;
  stockQuantity: number;
  bestSeller: boolean;
  featured: boolean;
  active: boolean;
  isSample: boolean;
  averageRating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProductImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true },
    alt: { type: String, trim: true, default: '' },
    isSample: { type: Boolean, default: false },
  },
  { _id: false }
);

const PackSizeSchema = new Schema<IPackSize>(
  {
    label: { type: String, required: true, trim: true, maxlength: 40 },
    weightGrams: { type: Number, min: 1 },
    originalPrice: { type: Number, required: true, min: 0 },
    offerPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: function (this: IPackSize, val: number) {
          return val <= this.originalPrice;
        },
        message: 'Offer price must be less than or equal to original price',
      },
    },
    isCustom: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const ProductSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    foodType: {
      type: String,
      enum: ['VEG', 'NON-VEG'],
      required: true,
      index: true,
    },
    shortDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 260,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    ingredients: {
      type: [String],
      default: [],
    },
    spiceLevel: {
      type: String,
      enum: ['Mild', 'Medium', 'Spicy'],
      default: 'Medium',
    },
    storageTips: {
      type: String,
      trim: true,
      maxlength: 600,
    },
    images: {
      type: [ProductImageSchema],
      default: [],
    },
    packSizes: {
      type: [PackSizeSchema],
      validate: {
        validator: (val: IPackSize[]) => Array.isArray(val) && val.length > 0,
        message: 'At least one pack size is required',
      },
    },
    trackStock: {
      type: Boolean,
      default: false,
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    bestSeller: {
      type: Boolean,
      default: false,
      index: true,
    },
    featured: {
      type: Boolean,
      default: false,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

ProductSchema.index({ name: 'text', shortDescription: 'text', ingredients: 'text' });
ProductSchema.index({ active: 1, category: 1, foodType: 1 });
ProductSchema.index({ active: 1, bestSeller: 1, createdAt: -1 });

export const Product = mongoose.model<IProduct>('Product', ProductSchema);
