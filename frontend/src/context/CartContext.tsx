import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, FoodType, PackSize, SelectedCustomizationInput, SpiceLevel } from '../types';
import { api } from '../lib/api';

const CART_STORAGE_KEY = 'aap_cart_v1';

export interface ServerValidatedCart {
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  grandTotal: number;
  hasUnconfirmedItems: boolean;
  freeDeliveryThreshold: number;
  minimumOrderAmount: number;
  errors: string[];
}

interface CartContextValue {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  totalItemsCount: number;
  addItem: (item: Omit<CartItem, 'cartItemId'>) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  updatePackSize: (cartItemId: string, pack: PackSize) => void;
  updateItemCustomizations: (
    cartItemId: string,
    selectedCustomizations: SelectedCustomizationInput[]
  ) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  addCustomPickleRequest: (details: {
    customName: string;
    preferredIngredients: string;
    foodType: FoodType;
    quantityOrWeight: string;
    spiceLevel: SpiceLevel;
    instructions?: string;
    quantity: number;
    defaultPrice?: number | null;
  }) => void;
  totals: ServerValidatedCart;
  isValidating: boolean;
  revalidateCart: () => Promise<void>;
  lastAddedTick: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const buildCartSignature = (item: Omit<CartItem, 'cartItemId'>): string => {
  if (item.isCustomRequest) {
    return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }
  const custSig = [...(item.selectedCustomizations || [])]
    .sort((a, b) => a.optionId.localeCompare(b.optionId))
    .map((c) => `${c.optionId}:${[...c.selectedValues].sort().join(',')}`)
    .join('|');
  return `${item.productId}::${item.packSizeLabel}::${custSig}`;
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [lastAddedTick, setLastAddedTick] = useState(0);
  const [serverTotals, setServerTotals] = useState<ServerValidatedCart | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const revalidateCart = useCallback(async () => {
    if (items.length === 0) {
      setServerTotals({
        subtotal: 0,
        discountTotal: 0,
        deliveryCharge: 0,
        grandTotal: 0,
        hasUnconfirmedItems: false,
        freeDeliveryThreshold: 999,
        minimumOrderAmount: 0,
        errors: [],
      });
      return;
    }

    setIsValidating(true);
    try {
      const payload = items.map((item) => ({
        isCustomRequest: item.isCustomRequest,
        productId: item.productId,
        packSizeLabel: item.packSizeLabel,
        quantity: item.quantity,
        selectedCustomizations: item.selectedCustomizations.map((c) => ({
          optionId: c.optionId,
          selectedValues: c.selectedValues,
        })),
        customRequestDetails: item.customRequestDetails,
      }));
      const { data } = await api.post<ServerValidatedCart & { items: Array<{ unitOriginalPrice: number; unitOfferPrice: number; priceRequiresConfirmation: boolean }> }>('/cart/validate', {
        items: payload,
      });
      setServerTotals({
        subtotal: data.subtotal,
        discountTotal: data.discountTotal,
        deliveryCharge: data.deliveryCharge,
        grandTotal: data.grandTotal,
        hasUnconfirmedItems: data.hasUnconfirmedItems,
        freeDeliveryThreshold: data.freeDeliveryThreshold,
        minimumOrderAmount: data.minimumOrderAmount,
        errors: data.errors || [],
      });
    } catch {
      // Fall back to local calculation when offline/unreachable
    } finally {
      setIsValidating(false);
    }
  }, [items]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void revalidateCart();
    }, 150);
    return () => clearTimeout(timer);
  }, [revalidateCart]);

  const localTotals = useMemo<ServerValidatedCart>(() => {
    let subtotal = 0;
    let discountTotal = 0;
    let hasUnconfirmedItems = false;

    for (const item of items) {
      if (item.priceRequiresConfirmation) {
        hasUnconfirmedItems = true;
        continue;
      }
      const extra = item.selectedCustomizations.reduce((s, c) => s + (c.extraCharge || 0), 0);
      const unitFinal = item.unitOfferPrice + extra;
      subtotal += unitFinal * item.quantity;
      discountTotal += Math.max(0, item.unitOriginalPrice - item.unitOfferPrice) * item.quantity;
    }

    const freeThreshold = serverTotals?.freeDeliveryThreshold ?? 999;
    const baseDelivery = subtotal > 0 && subtotal < freeThreshold ? 60 : 0;

    return {
      subtotal,
      discountTotal,
      deliveryCharge: baseDelivery,
      grandTotal: subtotal + baseDelivery,
      hasUnconfirmedItems,
      freeDeliveryThreshold: freeThreshold,
      minimumOrderAmount: serverTotals?.minimumOrderAmount ?? 0,
      errors: [],
    };
  }, [items, serverTotals?.freeDeliveryThreshold, serverTotals?.minimumOrderAmount]);

  const totals = serverTotals || localTotals;

  const addItem = useCallback((newItem: Omit<CartItem, 'cartItemId'>) => {
    const sig = buildCartSignature(newItem);
    setItems((prev) => {
      const existing = prev.find((i) => i.cartItemId === sig);
      if (existing) {
        return prev.map((i) =>
          i.cartItemId === sig
            ? { ...i, quantity: Math.min(100, i.quantity + newItem.quantity) }
            : i
        );
      }
      return [...prev, { ...newItem, cartItemId: sig }];
    });
    setLastAddedTick((t) => t + 1);
    setIsDrawerOpen(true);
  }, []);

  const addCustomPickleRequest = useCallback(
    (details: {
      customName: string;
      preferredIngredients: string;
      foodType: FoodType;
      quantityOrWeight: string;
      spiceLevel: SpiceLevel;
      instructions?: string;
      quantity: number;
      defaultPrice?: number | null;
    }) => {
      const hasAdminPrice = typeof details.defaultPrice === 'number' && details.defaultPrice > 0;
      const item: Omit<CartItem, 'cartItemId'> = {
        isCustomRequest: true,
        productName: details.customName,
        foodType: details.foodType,
        packSizeLabel: details.quantityOrWeight,
        quantity: details.quantity,
        unitOriginalPrice: hasAdminPrice ? details.defaultPrice! : 0,
        unitOfferPrice: hasAdminPrice ? details.defaultPrice! : 0,
        selectedCustomizations: [],
        priceRequiresConfirmation: !hasAdminPrice,
        customRequestDetails: {
          customName: details.customName,
          preferredIngredients: details.preferredIngredients,
          foodType: details.foodType,
          quantityOrWeight: details.quantityOrWeight,
          spiceLevel: details.spiceLevel,
          instructions: details.instructions,
        },
      };
      addItem(item);
    },
    [addItem]
  );

  const updateQuantity = useCallback((cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.cartItemId === cartItemId ? { ...i, quantity: Math.min(100, quantity) } : i
      )
    );
  }, []);

  const updatePackSize = useCallback((cartItemId: string, pack: PackSize) => {
    setItems((prev) => {
      const target = prev.find((i) => i.cartItemId === cartItemId);
      if (!target) return prev;
      const updated: Omit<CartItem, 'cartItemId'> = {
        ...target,
        packSizeLabel: pack.label,
        unitOriginalPrice: pack.originalPrice,
        unitOfferPrice: pack.offerPrice,
      };
      const newSig = buildCartSignature(updated);
      const filtered = prev.filter((i) => i.cartItemId !== cartItemId);
      const mergeTarget = filtered.find((i) => i.cartItemId === newSig);
      if (mergeTarget) {
        return filtered.map((i) =>
          i.cartItemId === newSig
            ? { ...i, quantity: Math.min(100, i.quantity + updated.quantity) }
            : i
        );
      }
      return [...filtered, { ...updated, cartItemId: newSig }];
    });
  }, []);

  const updateItemCustomizations = useCallback(
    (cartItemId: string, selectedCustomizations: SelectedCustomizationInput[]) => {
      setItems((prev) => {
        const target = prev.find((i) => i.cartItemId === cartItemId);
        if (!target) return prev;
        const updated: Omit<CartItem, 'cartItemId'> = {
          ...target,
          selectedCustomizations,
        };
        const newSig = buildCartSignature(updated);
        const filtered = prev.filter((i) => i.cartItemId !== cartItemId);
        const mergeTarget = filtered.find((i) => i.cartItemId === newSig);
        if (mergeTarget) {
          return filtered.map((i) =>
            i.cartItemId === newSig
              ? { ...i, quantity: Math.min(100, i.quantity + updated.quantity) }
              : i
          );
        }
        return [...filtered, { ...updated, cartItemId: newSig }];
      });
    },
    []
  );

  const removeItem = useCallback((cartItemId: string) => {
    setItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItemsCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        totalItemsCount,
        addItem,
        updateQuantity,
        updatePackSize,
        updateItemCustomizations,
        removeItem,
        clearCart,
        addCustomPickleRequest,
        totals,
        isValidating,
        revalidateCart,
        lastAddedTick,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextValue => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
};
