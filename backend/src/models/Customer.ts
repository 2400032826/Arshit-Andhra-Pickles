import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomer extends Document {
  email: string;
  name?: string;
  mobile?: string;
  sessionVersion: number;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },
    name: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    mobile: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Invalid 10-digit Indian mobile number'],
    },
    sessionVersion: {
      type: Number,
      default: 1,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

CustomerSchema.index(
  { mobile: 1 },
  {
    unique: true,
    partialFilterExpression: { mobile: { $type: 'string' } },
  }
);

export const Customer = mongoose.model<ICustomer>('Customer', CustomerSchema);
