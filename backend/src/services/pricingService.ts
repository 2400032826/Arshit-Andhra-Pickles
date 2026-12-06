import mongoose from 'mongoose';
import { Product } from '../models/Product';
import { CustomizationOption } from '../models/CustomizationOption';
import { StoreSettings } from '../models/StoreSettings';
import { IOrderItem, ISelectedCustomization } from '../models/Order';
import { FoodType, SpiceLevel } from '../models/Product';

export interface CartInputItem {
  isCustomRequest?: boolean;
  productId?: string;
  packSizeId?: string;
  packSizeLabel?: string;
  quantity: number;
  selectedCustomizations?: Array<{
    optionId?: string;
    selectedValues: string[];
  }>;
  customRequestDetails?: {
    customName: string;
    preferredIngredients: string;
    foodType: FoodType;
    quantityOrWeight: string;
    spiceLevel: SpiceLevel;
    instructions?: string;
  } | null;
}

export interface CalculatedCartResult {
  items: IOrderItem[];
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  grandTotal: number;
  hasUnconfirmedItems: boolean;
  freeDeliveryThreshold: number;
  minimumOrderAmount: number;
  errors: string[];
}

export const getOrCreateDefaultSettings = async () => {
  let settings = await StoreSettings.findOne({ singletonKey: 'default' });
  if (!settings) {
    settings = await StoreSettings.create({ singletonKey: 'default' });
  }
  return settings;
};

export const calculateCartFromDB = async (
  rawItems: CartInputItem[],
  options: { checkStock?: boolean } = {}
): Promise<CalculatedCartResult> => {
  const settings = await getOrCreateDefaultSettings();
  const errors: string[] = [];
  const calculatedItems: IOrderItem[] = [];

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      items: [],
      subtotal: 0,
      discountTotal: 0,
      deliveryCharge: 0,
      grandTotal: 0,
      hasUnconfirmedItems: false,
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
      minimumOrderAmount: settings.minimumOrderAmount,
      errors: ['Cart is empty'],
    };
  }

  const productIds = rawItems
    .filter((i) => !i.isCustomRequest && i.productId && mongoose.Types.ObjectId.isValid(i.productId))
    .map((i) => new mongoose.Types.ObjectId(i.productId!));

  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const activeCustomizations = await CustomizationOption.find({ enabled: true }).lean();

  let subtotal = 0;
  let discountTotal = 0;
  let hasUnconfirmedItems = false;

  for (let idx = 0; idx < rawItems.length; idx++) {
    const input = rawItems[idx];
    const qty = Math.max(1, Math.min(100, Math.floor(Number(input.quantity) || 1)));

    if (input.isCustomRequest) {
      if (!settings.customPickleRequestEnabled) {
        errors.push('Custom pickle requests are currently disabled.');
        continue;
      }
      if (!input.customRequestDetails?.customName || !input.customRequestDetails?.preferredIngredients) {
        errors.push(`Custom pickle item #${idx + 1} is missing required details.`);
        continue;
      }

      const adminPrice =
        typeof settings.customPickleDefaultPrice === 'number' && settings.customPickleDefaultPrice > 0
          ? settings.customPickleDefaultPrice
          : null;

      const requiresConfirmation = adminPrice === null;
      if (requiresConfirmation) {
        hasUnconfirmedItems = true;
      }

      const unitPrice = adminPrice ?? 0;
      const lineTotal = requiresConfirmation ? 0 : unitPrice * qty;
      subtotal += lineTotal;

      calculatedItems.push({
        isCustomRequest: true,
        productName: input.customRequestDetails.customName.trim(),
        foodType: input.customRequestDetails.foodType,
        packSizeLabel: input.customRequestDetails.quantityOrWeight.trim(),
        quantity: qty,
        unitOriginalPrice: unitPrice,
        unitOfferPrice: unitPrice,
        customizationExtraCharge: 0,
        unitFinalPrice: unitPrice,
        lineTotal,
        priceRequiresConfirmation: requiresConfirmation,
        selectedCustomizations: [],
        customRequestDetails: {
          customName: input.customRequestDetails.customName.trim(),
          preferredIngredients: input.customRequestDetails.preferredIngredients.trim(),
          foodType: input.customRequestDetails.foodType,
          quantityOrWeight: input.customRequestDetails.quantityOrWeight.trim(),
          spiceLevel: input.customRequestDetails.spiceLevel || 'Medium',
          instructions: input.customRequestDetails.instructions?.trim() || undefined,
        },
      });
      continue;
    }

    if (!input.productId || !productMap.has(input.productId)) {
      errors.push(`Product in item #${idx + 1} could not be found.`);
      continue;
    }

    const product = productMap.get(input.productId)!;
    if (!product.active) {
      errors.push(`"${product.name}" is currently inactive or unavailable.`);
      continue;
    }

    const pack = product.packSizes.find((p) => {
      if (p.active === false) return false;
      if (input.packSizeId && p._id && p._id.toString() === input.packSizeId) return true;
      if (input.packSizeLabel && p.label === input.packSizeLabel) return true;
      return false;
    });

    if (!pack) {
      errors.push(
        `Selected pack size "${input.packSizeLabel || input.packSizeId || 'unknown'}" is unavailable for ${product.name}.`
      );
      continue;
    }

    if (options.checkStock && product.trackStock && product.stockQuantity < qty) {
      errors.push(
        `Insufficient stock for ${product.name} (${product.stockQuantity} jar${
          product.stockQuantity === 1 ? '' : 's'
        } remaining).`
      );
      continue;
    }

    const selectedCustomizations: ISelectedCustomization[] = [];
    let customizationExtraCharge = 0;

    const applicableOptions = activeCustomizations.filter((opt) => {
      const noFilter =
        (!opt.applicableProducts || opt.applicableProducts.length === 0) &&
        (!opt.applicableCategories || opt.applicableCategories.length === 0);
      if (noFilter) return true;
      const matchesProduct = opt.applicableProducts?.some(
        (pid) => pid.toString() === product._id.toString()
      );
      const matchesCategory = opt.applicableCategories?.some(
        (cid) => cid.toString() === product.category.toString()
      );
      return Boolean(matchesProduct || matchesCategory);
    });

    const inputCustomMap = new Map(
      (input.selectedCustomizations || [])
        .filter((sc) => sc.optionId)
        .map((sc) => [sc.optionId!, sc.selectedValues || []])
    );

    for (const opt of applicableOptions) {
      const chosenValues = (inputCustomMap.get(opt._id.toString()) || [])
        .map((v) => String(v).trim())
        .filter(Boolean);

      if (opt.required && chosenValues.length === 0) {
        errors.push(`"${opt.label}" is required for ${product.name}.`);
        continue;
      }

      if (chosenValues.length === 0) continue;

      if (opt.type === 'notes' || opt.type === 'special_instructions' || opt.type === 'text') {
        const noteCharge = opt.extraCharge || 0;
        customizationExtraCharge += noteCharge;
        selectedCustomizations.push({
          optionId: opt._id,
          label: opt.label,
          selectedValues: [chosenValues.join(' ').slice(0, 300)],
          extraCharge: noteCharge,
        });
      } else {
        let optionCharge = 0;
        const validLabels: string[] = [];
        for (const val of chosenValues) {
          const choice = opt.choices.find(
            (c) => c.active !== false && (c.value === val || c.label === val)
          );
          if (choice) {
            validLabels.push(choice.label);
            optionCharge += choice.extraCharge || 0;
          }
        }
        if (validLabels.length > 0) {
          customizationExtraCharge += optionCharge;
          selectedCustomizations.push({
            optionId: opt._id,
            label: opt.label,
            selectedValues: validLabels,
            extraCharge: optionCharge,
          });
        }
      }
    }

    const unitFinalPrice = pack.offerPrice + customizationExtraCharge;
    const lineTotal = unitFinalPrice * qty;
    const itemDiscount = Math.max(0, pack.originalPrice - pack.offerPrice) * qty;

    subtotal += lineTotal;
    discountTotal += itemDiscount;

    calculatedItems.push({
      product: product._id,
      isCustomRequest: false,
      productName: product.name,
      productSlug: product.slug,
      imageUrl: product.images?.[0]?.url || undefined,
      foodType: product.foodType,
      packSizeLabel: pack.label,
      quantity: qty,
      unitOriginalPrice: pack.originalPrice,
      unitOfferPrice: pack.offerPrice,
      customizationExtraCharge,
      unitFinalPrice,
      lineTotal,
      priceRequiresConfirmation: false,
      selectedCustomizations,
    });
  }

  let deliveryCharge = 0;
  if (subtotal > 0) {
    if (settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold) {
      deliveryCharge = 0;
    } else {
      deliveryCharge = settings.deliveryCharge;
    }
  }

  const grandTotal = subtotal + deliveryCharge;

  return {
    items: calculatedItems,
    subtotal,
    discountTotal,
    deliveryCharge,
    grandTotal,
    hasUnconfirmedItems,
    freeDeliveryThreshold: settings.freeDeliveryThreshold,
    minimumOrderAmount: settings.minimumOrderAmount,
    errors,
  };
};
