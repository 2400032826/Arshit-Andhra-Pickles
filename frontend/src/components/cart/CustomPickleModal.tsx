import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { SpiceLevelSelector } from '../ui/SpiceLevelSelector';
import { useCart } from '../../context/CartContext';
import { useStorefront } from '../../context/StorefrontContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../lib/utils';

const schema = z.object({
  customName: z.string().trim().min(2, 'Enter a name for your custom pickle').max(140),
  preferredIngredients: z
    .string()
    .trim()
    .min(3, 'Describe preferred ingredients or recipe style')
    .max(500),
  foodType: z.enum(['VEG', 'NON-VEG']),
  quantityOrWeight: z.string().trim().min(1, 'Specify weight (e.g. 500g, 1kg)').max(60),
  spiceLevel: z.enum(['Mild', 'Medium', 'Spicy']),
  quantity: z.number().int().min(1).max(20),
  instructions: z.string().trim().max(500).optional(),
});

type FormValues = z.infer<typeof schema>;

interface CustomPickleModalProps {
  open: boolean;
  onClose: () => void;
}

export const CustomPickleModal: React.FC<CustomPickleModalProps> = ({ open, onClose }) => {
  const { settings } = useStorefront();
  const { addCustomPickleRequest } = useCart();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      foodType: 'VEG',
      quantityOrWeight: '500g',
      spiceLevel: 'Medium',
      quantity: 1,
    },
  });

  const spiceLevel = watch('spiceLevel');
  const defaultPrice = settings.customPickleDefaultPrice;

  const onSubmit = (values: FormValues) => {
    addCustomPickleRequest({
      ...values,
      defaultPrice,
    });
    showToast(`Custom pickle request "${values.customName}" added to cart`, 'success');
    reset();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Request a Custom Homemade Pickle" maxWidthClass="max-w-xl">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="rounded-btn bg-cream-100 border border-gold-500/35 p-3 text-xs text-ink-900">
          {typeof defaultPrice === 'number' && defaultPrice > 0 ? (
            <span>
              Base custom batch price: <strong>{formatINR(defaultPrice)}</strong> per jar.
            </span>
          ) : (
            <span>
              <strong>Price: Requires confirmation.</strong> Custom recipe requests are excluded from your online payable total and confirmed with you on WhatsApp before preparation.
            </span>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-ink-900 mb-1">
            Custom Pickle Name *
          </label>
          <input
            type="text"
            placeholder="E.g., Garlic-Free Bellam Avakai or Special Magaya"
            {...register('customName')}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
          />
          {errors.customName && (
            <p className="text-xs text-nonveg-600 mt-1">{errors.customName.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">Type *</label>
            <div className="flex gap-3">
              {(['VEG', 'NON-VEG'] as const).map((t) => (
                <label
                  key={t}
                  className="flex-1 flex items-center justify-center gap-2 rounded-btn border border-maroon-700/20 bg-cream-50 py-2.5 px-3 text-sm font-medium cursor-pointer has-[:checked]:border-maroon-700 has-[:checked]:bg-maroon-700/10"
                >
                  <input type="radio" value={t} {...register('foodType')} className="accent-maroon-700" />
                  {t}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Pack Weight / Quantity *
            </label>
            <input
              type="text"
              placeholder="e.g. 500g or 1kg"
              {...register('quantityOrWeight')}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
            />
            {errors.quantityOrWeight && (
              <p className="text-xs text-nonveg-600 mt-1">{errors.quantityOrWeight.message}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-ink-900 mb-1.5">Spice Level</label>
          <SpiceLevelSelector
            value={spiceLevel}
            onChange={(lvl) => setValue('spiceLevel', lvl)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-ink-900 mb-1">
            Preferred Ingredients & Style *
          </label>
          <textarea
            rows={3}
            placeholder="List key ingredients, oil preference, or dietary notes (e.g., cold-pressed sesame oil, no garlic, low salt)..."
            {...register('preferredIngredients')}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
          />
          {errors.preferredIngredients && (
            <p className="text-xs text-nonveg-600 mt-1">{errors.preferredIngredients.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">Number of Jars</label>
            <input
              type="number"
              min={1}
              max={20}
              {...register('quantity', { valueAsNumber: true })}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Additional Instructions
            </label>
            <input
              type="text"
              placeholder="Optional packing or delivery note"
              {...register('instructions')}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Add Custom Request to Cart
          </Button>
        </div>
      </form>
    </Modal>
  );
};
