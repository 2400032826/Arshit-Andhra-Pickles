import bcrypt from 'bcryptjs';
import { Admin } from '../models/Admin';
import { Category } from '../models/Category';
import { CustomizationOption } from '../models/CustomizationOption';
import { StoreSettings } from '../models/StoreSettings';

export const DEFAULT_CATEGORIES = [
  {
    name: 'Veg Pickles',
    slug: 'veg-pickles',
    description: 'Traditional vegetarian Andhra pickles.',
    iconName: 'leaf',
    displayOrder: 1,
    active: true,
  },
  {
    name: 'Non-Veg Pickles',
    slug: 'non-veg-pickles',
    description: 'Authentic homestyle meat and seafood Andhra pickles.',
    iconName: 'flame',
    displayOrder: 2,
    active: true,
  },
  {
    name: 'Mango Pickles',
    slug: 'mango-pickles',
    description: 'Avakai, Magaya, and traditional raw mango varieties.',
    iconName: 'sun',
    displayOrder: 3,
    active: true,
  },
  {
    name: 'Gongura Pickles',
    slug: 'gongura-pickles',
    description: 'Tangy red-sorrel Gongura pachadi varieties.',
    iconName: 'sparkles',
    displayOrder: 4,
    active: true,
  },
  {
    name: 'Tomato Pickles',
    slug: 'tomato-pickles',
    description: 'Sun-ripened Andhra tomato nilava pachadi.',
    iconName: 'heart',
    displayOrder: 5,
    active: true,
  },
  {
    name: 'Chicken Pickles',
    slug: 'chicken-pickles',
    description: 'Boneless and bone-in Andhra chicken pickles.',
    iconName: 'utensils',
    displayOrder: 6,
    active: true,
  },
  {
    name: 'Prawn Pickles',
    slug: 'prawn-pickles',
    description: 'Coastal Andhra style royya pachadi.',
    iconName: 'fish',
    displayOrder: 7,
    active: true,
  },
  {
    name: 'Fish Pickles',
    slug: 'fish-pickles',
    description: 'Traditional Andhra fish pickles.',
    iconName: 'waves',
    displayOrder: 8,
    active: true,
  },
  {
    name: 'Other Pickles',
    slug: 'other-pickles',
    description: 'Amla, Red Chilli, Lemon, Ginger, and seasonal pickles.',
    iconName: 'jar',
    displayOrder: 9,
    active: true,
  },
];

export const seedDefaults = async (adminCredentials?: {
  email: string;
  password: string;
  name?: string;
}) => {
  // 1. Seed First Admin (credentials from env)
  if (adminCredentials?.email && adminCredentials?.password) {
    const existingAdmin = await Admin.findOne({ email: adminCredentials.email.toLowerCase() });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(adminCredentials.password, 12);
      await Admin.create({
        email: adminCredentials.email.toLowerCase(),
        name: adminCredentials.name || 'Store Owner',
        passwordHash,
        role: 'admin',
        active: true,
      });
    }
  }

  // 2. Seed StoreSettings (blank/safe defaults; only WhatsApp 8884479045 pre-populated)
  const existingSettings = await StoreSettings.findOne({ singletonKey: 'default' });
  if (!existingSettings) {
    await StoreSettings.create({
      singletonKey: 'default',
      storeName: 'Sri Arshith Andhra Pickles',
      tagline: 'Traditional Taste... Forever',
      logoUrl: '/images/brand-logo.png',
      whatsappNumber: '8884479045',
      contactPhone: '',
      email: '',
      address: '',
      deliveryCharge: 60,
      freeDeliveryThreshold: 999,
      minimumOrderAmount: 0,
      paymentConfig: {
        codEnabled: true,
        upiEnabled: false,
        upiId: '',
        upiDisplayName: 'Sri Arshith Andhra Pickles',
        upiInstructions: '',
      },
      customPickleRequestEnabled: true,
      customPickleDefaultPrice: null,
      heroTitle: 'Traditional Taste... Forever',
      heroSubtitle:
        'Authentic homemade-style Andhra pickles crafted with traditional recipes.',
      heroImageUrl: '',
      trustClaims: [],
      whyChooseUs: [],
      banners: [],
      testimonials: [],
      aboutStory: {
        headline: 'Our Story',
        body: '',
        highlights: [],
        imageUrl: '',
      },
      termsAndConditions: '',
      privacyPolicy: '',
    });
  }

  // 3. Seed Default Categories
  for (const cat of DEFAULT_CATEGORIES) {
    await Category.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { new: true, upsert: true }
    );
  }

  // 4. Seed Default Customization Option Definitions
  const defaultCustomizations = [
    {
      key: 'spice-level',
      type: 'spice_level',
      label: 'Spice Level',
      description: 'Choose your preferred spice level.',
      required: true,
      extraCharge: 0,
      enabled: true,
      displayOrder: 1,
      choices: [
        { label: 'Mild', value: 'mild', extraCharge: 0, active: true },
        { label: 'Medium', value: 'medium', extraCharge: 0, active: true },
        { label: 'Spicy', value: 'spicy', extraCharge: 0, active: true },
      ],
    },
    {
      key: 'oil-preference',
      type: 'oil_preference',
      label: 'Oil Preference',
      description: 'Select your preferred cooking oil.',
      required: false,
      extraCharge: 0,
      enabled: true,
      displayOrder: 2,
      choices: [
        { label: 'Traditional Gingelly (Sesame) Oil', value: 'gingelly-oil', extraCharge: 0, active: true },
        { label: 'Cold-Pressed Groundnut Oil', value: 'groundnut-oil', extraCharge: 20, active: true },
      ],
    },
    {
      key: 'extra-ingredients',
      type: 'extra_ingredients',
      label: 'Extra Add-ons',
      description: 'Optional add-ons for your jar.',
      required: false,
      extraCharge: 0,
      enabled: true,
      displayOrder: 3,
      choices: [
        { label: 'Extra Garlic Cloves', value: 'extra-garlic', extraCharge: 25, active: true },
        { label: 'Extra Tadka', value: 'extra-tadka', extraCharge: 15, active: true },
      ],
    },
    {
      key: 'special-instructions',
      type: 'notes',
      label: 'Special Instructions',
      description: 'Optional preparation or packing note.',
      required: false,
      extraCharge: 0,
      enabled: true,
      displayOrder: 4,
      choices: [],
    },
  ];

  for (const opt of defaultCustomizations) {
    await CustomizationOption.findOneAndUpdate(
      { key: opt.key },
      { $setOnInsert: opt },
      { new: true, upsert: true }
    );
  }
};
