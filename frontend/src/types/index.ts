export type FoodType = 'VEG' | 'NON-VEG';
export type SpiceLevel = 'Mild' | 'Medium' | 'Spicy';
export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Dispatch'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image?: { url: string; publicId?: string };
  iconName?: string;
  displayOrder: number;
  active: boolean;
}

export interface ProductImage {
  url: string;
  publicId?: string;
  alt?: string;
  isSample?: boolean;
}

export interface PackSize {
  _id?: string;
  label: string;
  weightGrams?: number;
  originalPrice: number;
  offerPrice: number;
  isCustom?: boolean;
  active?: boolean;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  category: Category | string;
  foodType: FoodType;
  shortDescription: string;
  description: string;
  ingredients: string[];
  spiceLevel: SpiceLevel;
  storageTips?: string;
  images: ProductImage[];
  packSizes: PackSize[];
  trackStock: boolean;
  stockQuantity: number;
  bestSeller: boolean;
  featured: boolean;
  active: boolean;
  isSample?: boolean;
  averageRating: number;
  reviewCount: number;
  createdAt: string;
}

export interface CustomizationChoice {
  _id?: string;
  label: string;
  value: string;
  extraCharge: number;
  active: boolean;
}

export interface CustomizationOption {
  _id: string;
  key: string;
  type:
    | 'spice_level'
    | 'oil_preference'
    | 'extra_ingredients'
    | 'special_instructions'
    | 'notes'
    | 'single_select'
    | 'multi_select'
    | 'text';
  label: string;
  description?: string;
  choices: CustomizationChoice[];
  required: boolean;
  extraCharge: number;
  enabled: boolean;
  applicableProducts: Array<string | { _id: string; name: string }>;
  applicableCategories: Array<string | { _id: string; name: string }>;
  displayOrder: number;
}

export interface StoreSettingsPublic {
  storeName: string;
  tagline: string;
  logoUrl: string;
  whatsappNumber: string;
  contactPhone: string;
  email: string;
  address: string;
  latitude: number;
  longitude: number;
  businessHours: {
    enabled: boolean;
    daysLabel: string;
    openTime: string;
    closeTime: string;
    closedDays: number[];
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
  trustClaims: Array<{ text: string; enabled: boolean }>;
  whyChooseUs: Array<{ title: string; description: string; icon: string; enabled: boolean }>;
  banners: Array<{
    _id?: string;
    title: string;
    subtitle: string;
    badgeText?: string;
    ctaText: string;
    ctaLink: string;
    imageUrl?: string;
    active: boolean;
    displayOrder: number;
  }>;
  testimonials: Array<{
    _id?: string;
    customerName: string;
    location: string;
    rating: number;
    comment: string;
    active: boolean;
  }>;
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
    fileType: 'image' | 'pdf';
    uploadedAt: string;
  } | null;
}

export interface SelectedCustomizationInput {
  optionId: string;
  label: string;
  selectedValues: string[];
  extraCharge: number;
}

export interface CartItem {
  cartItemId: string;
  isCustomRequest: boolean;
  productId?: string;
  productSlug?: string;
  productName: string;
  foodType: FoodType;
  imageUrl?: string;
  packSizeLabel: string;
  availablePackSizes?: PackSize[];
  quantity: number;
  unitOriginalPrice: number;
  unitOfferPrice: number;
  selectedCustomizations: SelectedCustomizationInput[];
  priceRequiresConfirmation: boolean;
  customRequestDetails?: {
    customName: string;
    preferredIngredients: string;
    foodType: FoodType;
    quantityOrWeight: string;
    spiceLevel: SpiceLevel;
    instructions?: string;
  };
}

export interface OrderRecord {
  _id: string;
  orderNumber: string;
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
  items: Array<{
    product?: string;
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
    selectedCustomizations: Array<{
      optionId?: string;
      label: string;
      selectedValues: string[];
      extraCharge: number;
    }>;
    customRequestDetails?: {
      customName: string;
      preferredIngredients: string;
      foodType: FoodType;
      quantityOrWeight: string;
      spiceLevel: SpiceLevel;
      instructions?: string;
    };
  }>;
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  grandTotal: number;
  hasUnconfirmedItems: boolean;
  paymentMethod: 'COD' | 'UPI';
  paymentStatus: 'Pending' | 'Awaiting Verification' | 'Verified' | 'Not Applicable';
  upiReference?: string;
  status: OrderStatus;
  statusHistory: Array<{
    status: OrderStatus;
    timestamp: string;
    note?: string;
    updatedBy?: string;
  }>;
  expectedDeliveryDate?: string;
  cancellationReason?: string;
  cancellationComment?: string;
  cancelledAt?: string;
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
}
