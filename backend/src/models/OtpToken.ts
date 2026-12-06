import mongoose, { Document, Schema } from 'mongoose';

export interface IOtpToken extends Document {
  email: string;
  hash: string;
  expiresAt: Date;
  attempts: number;
  createdAt: Date;
}

const OtpTokenSchema = new Schema<IOtpToken>(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    hash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

// MongoDB TTL index automatically purges expired OTP tokens
OtpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpToken = mongoose.model<IOtpToken>('OtpToken', OtpTokenSchema);

// Tracks hourly OTP requests per email (1 hour TTL)
export interface IOtpRequestLog extends Document {
  email: string;
  expiresAt: Date;
  createdAt: Date;
}

const OtpRequestLogSchema = new Schema<IOtpRequestLog>({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

OtpRequestLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpRequestLog = mongoose.model<IOtpRequestLog>(
  'OtpRequestLog',
  OtpRequestLogSchema
);
