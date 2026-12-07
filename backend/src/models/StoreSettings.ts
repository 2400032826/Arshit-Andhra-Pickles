import mongoose, { Document, Schema } from 'mongoose';

export interface ITrustClaim {
  text: string;
  enabled: boolean;
}

export interface IWhyChooseUsItem {
  title: string;
  description: string;
  icon: string;
  enabled: boolean;
}

export interface IBanner {
  title: string;
  subtitle: string;
  badgeText?: string;
  ctaText: string;
  ctaLink: string;
  imageUrl?: string;
  active: boolean;
  displayOrder: number;
}

export interface ITestimonial {
  customerName: string;
  location: string;
  rating: number;
  comment: string;
  active: boolean;
  createdAt: Date;
}

export interface IStoreSettings extends Document {
  singletonKey: string;
  storeName: string;
  tagline: string;
  logoUrl: string;
  whatsappNumber: string;
  contactPhone: string;
  email: string;
  notificationEmail: string;
  address: string;
  latitude: number;
  longitude: number;
  businessHours: {
    enabled: boolean;
    daysLabel: string;
    openTime: string; // HH:mm 24h IST
    closeTime: string; // HH:mm 24h IST
    closedDays: number[]; // 0=Sun..6=Sat
  };
  socialLinks: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
  };
  deliveryCharge: number;
  freeDeliveryThreshold: number;
  minimumOrderAmount: number;
  estimatedDeliveryDays?: number | null;
  paymentConfig: {
    codEnabled: boolean;
    upiEnabled: boolean;
    upiId: string;
    upiDisplayName: string;
    upiInstructions: string;
  };
  customPickleRequestEnabled: boolean;
  customPickleDefaultPrice?: number | null;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  trustClaims: ITrustClaim[];
  whyChooseUs: IWhyChooseUsItem[];
  banners: IBanner[];
  testimonials: ITestimonial[];
  aboutStory: {
    headline: string;
    body: string;
    highlights: string[];
    imageUrl?: string;
  };
  termsAndConditions: string;
  privacyPolicy: string;
  foodLicence?: {
    url: string;
    publicId: string;
    fileType: 'image' | 'pdf';
    mimeType: string;
    fileName: string;
    uploadedAt: Date;
  } | null;
  updatedAt: Date;
}

const TrustClaimSchema = new Schema<ITrustClaim>(
  {
    text: { type: String, required: true, trim: true, maxlength: 80 },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const WhyChooseUsSchema = new Schema<IWhyChooseUsItem>(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 260 },
    icon: { type: String, default: 'sparkles', trim: true },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const BannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subtitle: { type: String, trim: true, maxlength: 260, default: '' },
    badgeText: { type: String, trim: true, maxlength: 40 },
    ctaText: { type: String, trim: true, maxlength: 40, default: 'Shop Now' },
    ctaLink: { type: String, trim: true, maxlength: 200, default: '/shop' },
    imageUrl: { type: String, trim: true },
    active: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

const TestimonialSchema = new Schema<ITestimonial>(
  {
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    location: { type: String, trim: true, maxlength: 80, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 500 },
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const StoreSettingsSchema = new Schema<IStoreSettings>(
  {
    singletonKey: { type: String, unique: true, default: 'default' },
    storeName: { type: String, default: 'Sri Arshith Andhra Pickles', trim: true },
    tagline: { type: String, default: 'Traditional Taste... Forever', trim: true },
    logoUrl: { type: String, default: '/images/brand-logo.jpg', trim: true },
    whatsappNumber: { type: String, default: '8884479045', trim: true },
    contactPhone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    notificationEmail: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    latitude: { type: Number, default: 16.398106 },
    longitude: { type: Number, default: 77.362017 },
    businessHours: {
      enabled: { type: Boolean, default: true },
      daysLabel: { type: String, default: 'Mon – Sun', trim: true },
      openTime: { type: String, default: '09:00', trim: true },
      closeTime: { type: String, default: '21:00', trim: true },
      closedDays: { type: [Number], default: [] },
    },
    socialLinks: {
      instagram: { type: String, default: '', trim: true },
      facebook: { type: String, default: '', trim: true },
      youtube: { type: String, default: '', trim: true },
    },
    deliveryCharge: { type: Number, default: 60, min: 0 },
    freeDeliveryThreshold: { type: Number, default: 999, min: 0 },
    minimumOrderAmount: { type: Number, default: 0, min: 0 },
    estimatedDeliveryDays: { type: Number, default: null, min: 1, max: 60 },
    paymentConfig: {
      codEnabled: { type: Boolean, default: true },
      upiEnabled: { type: Boolean, default: false },
      upiId: { type: String, default: '', trim: true },
      upiDisplayName: { type: String, default: 'Sri Arshith Andhra Pickles', trim: true },
      upiInstructions: {
        type: String,
        default: '',
        trim: true,
      },
    },
    customPickleRequestEnabled: { type: Boolean, default: true },
    customPickleDefaultPrice: { type: Number, default: null },
    heroTitle: { type: String, default: 'Traditional Taste... Forever', trim: true },
    heroSubtitle: {
      type: String,
      default: 'Authentic homemade-style Andhra pickles crafted with traditional recipes.',
      trim: true,
    },
    heroImageUrl: { type: String, default: '', trim: true },
    trustClaims: { type: [TrustClaimSchema], default: [] },
    whyChooseUs: { type: [WhyChooseUsSchema], default: [] },
    banners: { type: [BannerSchema], default: [] },
    testimonials: { type: [TestimonialSchema], default: [] },
    aboutStory: {
      headline: { type: String, default: 'Our Story', trim: true },
      body: {
        type: String,
        default: '',
        trim: true,
      },
      highlights: { type: [String], default: [] },
      imageUrl: { type: String, default: '', trim: true },
    },
    termsAndConditions: { type: String, default: '' },
    privacyPolicy: { type: String, default: '' },
    foodLicence: {
      type: {
        url: { type: String, required: true, trim: true },
        publicId: { type: String, required: true, trim: true },
        fileType: { type: String, enum: ['image', 'pdf'], required: true },
        mimeType: { type: String, required: true, trim: true },
        fileName: { type: String, required: true, trim: true },
        uploadedAt: { type: Date, default: Date.now },
      },
      default: null,
    },
  },
  { timestamps: true }
);

export const StoreSettings = mongoose.model<IStoreSettings>('StoreSettings', StoreSettingsSchema);
