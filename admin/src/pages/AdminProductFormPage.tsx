import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  UploadCloud,
  ImagePlus,
} from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Category, FoodType, PackSize, Product, ProductImage, SpiceLevel } from '../types';
import { Button } from '../components/ui/Button';
import { useToast } from '../context/ToastContext';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export const AdminProductFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('');
  const [foodType, setFoodType] = useState<FoodType>('VEG');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>('Medium');
  const [storageTips, setStorageTips] = useState('');
  const [images, setImages] = useState<ProductImage[]>([]);
  const [packSizes, setPackSizes] = useState<PackSize[]>([
    { label: '250g', weightGrams: 250, originalPrice: 150, offerPrice: 130, active: true },
    { label: '500g', weightGrams: 500, originalPrice: 280, offerPrice: 250, active: true },
    { label: '1kg', weightGrams: 1000, originalPrice: 520, offerPrice: 470, active: true },
  ]);
  const [trackStock, setTrackStock] = useState(false);
  const [stockQuantity, setStockQuantity] = useState(0);
  const [bestSeller, setBestSeller] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);

  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const { data } = await api.get<{ categories: Category[] }>('/admin/categories');
      return data.categories;
    },
  });

  const productQuery = useQuery({
    queryKey: ['admin-product', id],
    enabled: isEdit,
    queryFn: async () => {
      const { data } = await api.get<{ product: Product }>(`/admin/products/${id}`);
      return data.product;
    },
  });

  useEffect(() => {
    if (!isEdit && categoriesQuery.data?.length && !category) {
      setCategory(categoriesQuery.data[0]._id);
    }
  }, [isEdit, categoriesQuery.data, category]);

  useEffect(() => {
    const p = productQuery.data;
    if (!p) return;
    setName(p.name);
    setSlug(p.slug);
    setCategory(typeof p.category === 'object' ? p.category._id : p.category);
    setFoodType(p.foodType);
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setIngredientsText((p.ingredients || []).join(', '));
    setSpiceLevel(p.spiceLevel);
    setStorageTips(p.storageTips || '');
    setImages(p.images || []);
    setPackSizes(p.packSizes || []);
    setTrackStock(p.trackStock);
    setStockQuantity(p.stockQuantity);
    setBestSeller(p.bestSeller);
    setFeatured(p.featured);
    setActive(p.active);
  }, [productQuery.data]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        showToast(`${file.name}: Only JPG, PNG, and WebP images are allowed.`, 'error');
        return;
      }
      if (file.size > MAX_BYTES) {
        showToast(`${file.name}: Image must be 5MB or smaller.`, 'error');
        return;
      }
    }

    setUploading(true);
    try {
      const sigRes = await api.post<{
        signature: string;
        timestamp: number;
        folder: string;
        cloudName: string;
        apiKey: string;
      }>('/admin/uploads/signature', { folder: 'products' });

      const { signature, timestamp, folder, cloudName, apiKey } = sigRes.data;

      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('api_key', apiKey);
        formData.append('timestamp', String(timestamp));
        formData.append('signature', signature);
        formData.append('folder', folder);

        const uploadResp = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          { method: 'POST', body: formData }
        );
        if (!uploadResp.ok) {
          throw new Error('Cloudinary upload rejected.');
        }
        const json = await uploadResp.json();
        setImages((prev) => [
          ...prev,
          { url: json.secure_url, publicId: json.public_id, alt: name || file.name },
        ]);
      }
      showToast('Image(s) uploaded to Cloudinary', 'success');
    } catch (err) {
      showToast(
        getErrorMessage(err, 'Cloudinary upload unavailable. Check server Cloudinary env vars.'),
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= images.length) return;
    const copy = [...images];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setImages(copy);
  };

  const addPackSize = () => {
    setPackSizes((prev) => [
      ...prev,
      { label: '', originalPrice: 0, offerPrice: 0, isCustom: true, active: true },
    ]);
  };

  const updatePack = (idx: number, field: keyof PackSize, val: unknown) => {
    setPackSizes((prev) =>
      prev.map((pk, i) => (i === idx ? { ...pk, [field]: val } : pk))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (name.trim().length < 2) {
      setValidationError('Product name must be at least 2 characters.');
      return;
    }
    if (!category) {
      setValidationError('Please select a category.');
      return;
    }
    if (shortDescription.trim().length < 5) {
      setValidationError('Short description must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setValidationError('Full description must be at least 10 characters.');
      return;
    }
    if (packSizes.length === 0) {
      setValidationError('Add at least one pack size.');
      return;
    }
    for (const pk of packSizes) {
      if (!pk.label.trim()) {
        setValidationError('Every pack size needs a label (e.g. 250g).');
        return;
      }
      if (Number(pk.offerPrice) > Number(pk.originalPrice)) {
        setValidationError(`Offer price cannot exceed original price for pack "${pk.label}".`);
        return;
      }
    }

    // Include pasted manualImageUrl automatically if user forgot to click "Add URL"
    const finalImages = [...images];
    const pendingUrl = manualImageUrl.trim();
    if (pendingUrl) {
      if (!/^https?:\/\/.+|^\/.+/i.test(pendingUrl)) {
        setValidationError('Image URL must start with https://, http://, or /.');
        return;
      }
      finalImages.push({ url: pendingUrl, alt: name.trim() });
    }

    const payload = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      category,
      foodType,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      ingredients: ingredientsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      spiceLevel,
      storageTips: storageTips.trim(),
      images: finalImages,
      packSizes: packSizes.map((pk) => ({
        label: pk.label.trim(),
        weightGrams: pk.weightGrams ? Number(pk.weightGrams) : undefined,
        originalPrice: Number(pk.originalPrice),
        offerPrice: Number(pk.offerPrice),
        isCustom: Boolean(pk.isCustom),
        active: pk.active !== false,
      })),
      trackStock,
      stockQuantity: Number(stockQuantity) || 0,
      bestSeller,
      featured,
      active,
      isSample: false,
    };

    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/admin/products/${id}`, payload);
        showToast('Product updated successfully', 'success');
      } else {
        await api.post('/admin/products', payload);
        showToast('Product created successfully', 'success');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      navigate('/products');
    } catch (err) {
      setValidationError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Products
          </Link>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700 mt-1">
            {isEdit ? 'Edit Pickle Product' : 'Add New Pickle Product'}
          </h1>
        </div>
        <Button type="submit" variant="primary" isLoading={saving}>
          {isEdit ? 'Save Changes' : 'Create Product'}
        </Button>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-btn bg-nonveg-600/10 border border-nonveg-600/30 p-3.5 text-sm text-nonveg-600 font-medium"
        >
          {validationError}
        </div>
      )}

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">Basic Information</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-900 mb-1">
              Pickle Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Guntur Gongura Pickle"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-900 mb-1">
              URL Slug (auto-generated if blank)
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="guntur-gongura-pickle"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-900 mb-1">Category *</label>
            <select
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
            >
              {(categoriesQuery.data || []).map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-900 mb-1">Food Type *</label>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as FoodType)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
              >
                <option value="VEG">VEG</option>
                <option value="NON-VEG">NON-VEG</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-900 mb-1">Default Spice</label>
              <select
                value={spiceLevel}
                onChange={(e) => setSpiceLevel(e.target.value as SpiceLevel)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
              >
                <option value="Mild">Mild</option>
                <option value="Medium">Medium</option>
                <option value="Spicy">Spicy</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-900 mb-1">
            Short Description *
          </label>
          <input
            type="text"
            required
            maxLength={260}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-900 mb-1">
            Full Description *
          </label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-900 mb-1">
              Ingredients (comma-separated)
            </label>
            <input
              type="text"
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Raw Mango, Guntur Chilli, Sesame Oil"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-900 mb-1">
              Storage Tips
            </label>
            <input
              type="text"
              value={storageTips}
              onChange={(e) => setStorageTips(e.target.value)}
              placeholder="Use a dry spoon; store in a cool place."
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-maroon-700">
              Pack Sizes &amp; Pricing
            </h2>
            <p className="text-xs text-ink-600">
              Enter each pack size&apos;s own original price and offer price. Offer price must be ≤ original price.
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={addPackSize}>
            <Plus className="w-4 h-4" /> Add Pack Size
          </Button>
        </div>

        <div className="space-y-3">
          {packSizes.map((pk, idx) => (
            <div
              key={idx}
              className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end rounded-btn bg-cream-50 p-3 border border-maroon-700/10"
            >
              <div>
                <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                  Label *
                </label>
                <input
                  type="text"
                  required
                  value={pk.label}
                  onChange={(e) => updatePack(idx, 'label', e.target.value)}
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                  Weight (g)
                </label>
                <input
                  type="number"
                  value={pk.weightGrams || ''}
                  onChange={(e) => updatePack(idx, 'weightGrams', Number(e.target.value))}
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                  Original ₹ *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pk.originalPrice}
                  onChange={(e) => updatePack(idx, 'originalPrice', Number(e.target.value))}
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-ink-600 mb-1">
                  Offer ₹ *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={pk.offerPrice}
                  onChange={(e) => updatePack(idx, 'offerPrice', Number(e.target.value))}
                  className="w-full rounded-btn border border-maroon-700/20 bg-white px-2.5 py-2 text-sm"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                {packSizes.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPackSizes((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-nonveg-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          Product Images (Cloudinary Signed Upload)
        </h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`rounded-card border-2 border-dashed p-6 text-center transition-colors ${
            dragOver
              ? 'border-maroon-700 bg-maroon-700/5'
              : 'border-maroon-700/25 bg-cream-50/70'
          }`}
        >
          <UploadCloud className="w-8 h-8 text-maroon-700 mx-auto mb-2" />
          <p className="text-sm font-medium text-ink-900">
            Drag &amp; drop JPG, PNG, or WebP images here (max 5MB each)
          </p>
          <label className="inline-block mt-3 cursor-pointer">
            <span className="inline-flex items-center gap-2 rounded-btn bg-maroon-700 text-cream-50 px-4 py-2 text-xs font-semibold hover:bg-maroon-600">
              <ImagePlus className="w-4 h-4" />
              {uploading ? 'Uploading to Cloudinary...' : 'Choose Image Files'}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading}
              onChange={(e) => void handleFiles(e.target.files)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={manualImageUrl}
            onChange={(e) => setManualImageUrl(e.target.value)}
            placeholder="Or paste an image URL (e.g. https://res.cloudinary.com/...)"
            className="flex-1 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-xs"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              const trimmed = manualImageUrl.trim();
              if (!trimmed) return;
              if (!/^https?:\/\/.+|^\/.+/i.test(trimmed)) {
                showToast('Please enter a valid image URL starting with https:// or http://', 'error');
                return;
              }
              setImages((prev) => [...prev, { url: trimmed, alt: name || 'Product image' }]);
              setManualImageUrl('');
            }}
          >
            Add URL
          </Button>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="rounded-btn border border-maroon-700/15 bg-cream-50 p-2 space-y-2"
              >
                <img
                  src={img.url}
                  alt={img.alt || 'Product preview'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/images/brand-logo.png';
                  }}
                  className="aspect-[4/3] w-full object-cover rounded bg-cream-100"
                />
                <div className="flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => moveImage(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-cream-100 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, 1)}
                      disabled={idx === images.length - 1}
                      className="p-1 rounded hover:bg-cream-100 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-nonveg-600 hover:bg-nonveg-600/10 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-card bg-white border border-maroon-700/10 p-6 shadow-warm-sm space-y-4">
        <h2 className="font-heading text-lg font-bold text-maroon-700">
          Stock &amp; Visibility Flags
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-maroon-700"
            />
            Active on storefront
          </label>
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={bestSeller}
              onChange={(e) => setBestSeller(e.target.checked)}
              className="w-4 h-4 accent-maroon-700"
            />
            Best Seller
          </label>
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-maroon-700"
            />
            Featured Pickle
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-maroon-700/10">
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={trackStock}
              onChange={(e) => setTrackStock(e.target.checked)}
              className="w-4 h-4 accent-maroon-700"
            />
            Enable Stock Tracking
          </label>
          {trackStock && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-ink-600">Available Jars:</label>
              <input
                type="number"
                min={0}
                value={stockQuantity}
                onChange={(e) => setStockQuantity(Number(e.target.value))}
                className="w-24 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link to="/products">
          <Button type="button" variant="ghost">
            Cancel
          </Button>
        </Link>
        <Button type="submit" variant="primary" size="lg" isLoading={saving}>
          {isEdit ? 'Save Product Changes' : 'Create Pickle Product'}
        </Button>
      </div>
    </form>
  );
};
