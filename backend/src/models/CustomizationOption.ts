import mongoose, { Document, Schema, Types } from 'mongoose';

export type CustomizationType =
  | 'spice_level'
  | 'oil_preference'
  | 'extra_ingredients'
  | 'special_instructions'
  | 'notes'
  | 'single_select'
  | 'multi_select'
  | 'text';

export interface ICustomizationChoice {
  label: string;
  value: string;
  extraCharge: number;
  active: boolean;
}

export interface ICustomizationOption extends Document {
  key: string;
  type: CustomizationType;
  label: string;
  description?: string;
  choices: ICustomizationChoice[];
  required: boolean;
  extraCharge: number;
  enabled: boolean;
  applicableProducts: Types.ObjectId[];
  applicableCategories: Types.ObjectId[];
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const CustomizationChoiceSchema = new Schema<ICustomizationChoice>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: String, required: true, trim: true, maxlength: 80 },
    extraCharge: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const CustomizationOptionSchema = new Schema<ICustomizationOption>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: [
        'spice_level',
        'oil_preference',
        'extra_ingredients',
        'special_instructions',
        'notes',
        'single_select',
        'multi_select',
        'text',
      ],
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    choices: {
      type: [CustomizationChoiceSchema],
      default: [],
    },
    required: {
      type: Boolean,
      default: false,
    },
    extraCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    applicableProducts: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Product',
      },
    ],
    applicableCategories: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],
    displayOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

CustomizationOptionSchema.index({ enabled: 1, displayOrder: 1 });

export const CustomizationOption = mongoose.model<ICustomizationOption>(
  'CustomizationOption',
  CustomizationOptionSchema
);
