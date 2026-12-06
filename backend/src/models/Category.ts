import mongoose, { Document, Schema } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  description: string;
  image?: {
    url: string;
    publicId?: string;
  };
  iconName?: string;
  displayOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 400,
    },
    image: {
      url: { type: String, trim: true },
      publicId: { type: String, trim: true },
    },
    iconName: {
      type: String,
      default: 'jar',
      trim: true,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

CategorySchema.index({ displayOrder: 1, name: 1 });

export const Category = mongoose.model<ICategory>('Category', CategorySchema);
