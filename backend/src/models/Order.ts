import mongoose, { Document, Schema, Types } from 'mongoose';
import { FoodType, SpiceLevel } from './Product';

export type OrderStatus =
  | 'Pending'
  | 'Order Received'
  | 'Confirmed'
  | 'Awaiting Price Confirmation'
  | 'Price Confirmed'
  | 'Preparing'
  | 'Ready for Dispatch'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'UPI';
export type PaymentStatus = 'Pending' | 'Awaiting Verification' | 'Verified' | 'Not Applicable';

export interface ISelectedCustomization {
  optionId?: Types.ObjectId;
  label: string;
  selectedValues: string[];
  extraCharge: number;
}

export interface ICustomRequestDetails {
  customName: string;
  preferredIngredients: string;
  foodType: FoodType;
  quantityOrWeight: string;
  spiceLevel: SpiceLevel;
  instructions?: string;
}

export interface IOrderItem {
  product?: Types.ObjectId;
  isCustomRequest: boolean;
  productName: string;
  productSlug?: string;
  imageUrl?: string;
  foodType: FoodType;
  packSizeLabel: string;
  quantity: number;
  unitOriginalPrice: number;
  unitOfferPrice: number;
  customizationExtraCharge: number;
  unitFinalPrice: number;
  lineTotal: number;
  priceRequiresConfirmation: boolean;
  selectedCustomizations: ISelectedCustomization[];
  customRequestDetails?: ICustomRequestDetails;
}

export interface IStatusHistoryEntry {
  status: OrderStatus;
  timestamp: Date;
  note?: string;
  updatedBy?: string;
}

export interface IOrder extends Document {
  orderNumber: string;
  idempotencyKey?: string;
  customerId: Types.ObjectId;
  customer: {
    fullName: string;
    mobile: string;
    email?: string;
    addressLine: string;
    villageOrCity: string;
    district: string;
    state: string;
    pinCode: string;
    deliveryInstructions?: string;
  };
  items: IOrderItem[];
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  grandTotal: number;
  hasUnconfirmedItems: boolean;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  upiReference?: string;
  status: OrderStatus;
  statusHistory: IStatusHistoryEntry[];
  expectedDeliveryDate?: Date;
  cancellationReason?: string;
  cancellationComment?: string;
  cancelledAt?: Date;
  previousStatus?: string;
  cancelledByCustomerId?: mongoose.Types.ObjectId;
  priceConfirmedAt?: Date;
  priceConfirmedBy?: string;
  pricingNote?: string;
  internalNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

const SelectedCustomizationSchema = new Schema<ISelectedCustomization>(
  {
    optionId: { type: Schema.Types.ObjectId, ref: 'CustomizationOption' },
    label: { type: String, required: true, trim: true },
    selectedValues: [{ type: String, trim: true }],
    extraCharge: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const CustomRequestDetailsSchema = new Schema<ICustomRequestDetails>(
  {
    customName: { type: String, required: true, trim: true, maxlength: 140 },
    preferredIngredients: { type: String, required: true, trim: true, maxlength: 500 },
    foodType: { type: String, enum: ['VEG', 'NON-VEG'], required: true },
    quantityOrWeight: { type: String, required: true, trim: true, maxlength: 60 },
    spiceLevel: { type: String, enum: ['Mild', 'Medium', 'Spicy'], default: 'Medium' },
    instructions: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const OrderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    isCustomRequest: { type: Boolean, default: false },
    productName: { type: String, required: true, trim: true },
    productSlug: { type: String, trim: true },
    imageUrl: { type: String, trim: true },
    foodType: { type: String, enum: ['VEG', 'NON-VEG'], required: true },
    packSizeLabel: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, max: 100 },
    unitOriginalPrice: { type: Number, required: true, min: 0 },
    unitOfferPrice: { type: Number, required: true, min: 0 },
    customizationExtraCharge: { type: Number, default: 0, min: 0 },
    unitFinalPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    priceRequiresConfirmation: { type: Boolean, default: false },
    selectedCustomizations: { type: [SelectedCustomizationSchema], default: [] },
    customRequestDetails: { type: CustomRequestDetailsSchema },
  },
  { _id: false }
);

const StatusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: [
        'Pending',
        'Confirmed',
        'Preparing',
        'Ready for Dispatch',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
      ],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 300 },
    updatedBy: { type: String, trim: true },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    customer: {
      fullName: { type: String, required: true, trim: true, maxlength: 100 },
      mobile: {
        type: String,
        required: true,
        trim: true,
        match: [/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number required'],
        index: true,
      },
      email: { type: String, trim: true, lowercase: true, maxlength: 120 },
      addressLine: { type: String, required: true, trim: true, maxlength: 300 },
      villageOrCity: { type: String, required: true, trim: true, maxlength: 100 },
      district: { type: String, required: true, trim: true, maxlength: 100 },
      state: { type: String, required: true, trim: true, maxlength: 100 },
      pinCode: {
        type: String,
        required: true,
        trim: true,
        match: [/^\d{6}$/, 'Valid 6-digit PIN code required'],
      },
      deliveryInstructions: { type: String, trim: true, maxlength: 400 },
    },
    items: {
      type: [OrderItemSchema],
      validate: {
        validator: (val: IOrderItem[]) => Array.isArray(val) && val.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    hasUnconfirmedItems: { type: Boolean, default: false },
    paymentMethod: {
      type: String,
      enum: ['COD', 'UPI'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Awaiting Verification', 'Verified', 'Not Applicable'],
      default: 'Pending',
    },
    upiReference: { type: String, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: [
        'Pending',
        'Confirmed',
        'Preparing',
        'Ready for Dispatch',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
      ],
      default: 'Pending',
      index: true,
    },
    statusHistory: {
      type: [StatusHistorySchema],
      default: [],
    },
    expectedDeliveryDate: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    cancellationComment: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    cancelledAt: {
      type: Date,
    },
    previousStatus: {
      type: String,
      trim: true,
    },
    cancelledByCustomerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
    },
    priceConfirmedAt: {
      type: Date,
    },
    priceConfirmedBy: {
      type: String,
      trim: true,
    },
    pricingNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    internalNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ orderNumber: 1, 'customer.mobile': 1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
