import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Category, CustomizationChoice, CustomizationOption, Product } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../lib/utils';

const TYPES: Array<{ value: CustomizationOption['type']; label: string }> = [
  { value: 'spice_level', label: 'Spice Level' },
  { value: 'oil_preference', label: 'Oil Preference' },
  { value: 'extra_ingredients', label: 'Extra Ingredients (Multi-select)' },
  { value: 'notes', label: 'Notes / Special Instructions (Text)' },
  { value: 'single_select', label: 'Single Select' },
  { value: 'multi_select', label: 'Multi Select' },
];

export const AdminCustomizationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomizationOption | null>(null);
  const [type, setType] = useState<CustomizationOption['type']>('single_select');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [required, setRequired] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [extraCharge, setExtraCharge] = useState(0);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [choices, setChoices] = useState<CustomizationChoice[]>([]);
  const [applicableCategories, setApplicableCategories] = useState<string[]>([]);
  const [applicableProducts, setApplicableProducts] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const custQuery = useQuery({
    queryKey: ['admin-customizations'],
    queryFn: async () => {
      const { data } = await api.get<{ customizations: CustomizationOption[] }>(
        '/admin/customizations'
      );
      return data.customizations;
    },
  });

  const catQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const { data } = await api.get<{ categories: Category[] }>('/admin/categories');
      return data.categories;
    },
  });

  const prodQuery = useQuery({
    queryKey: ['admin-products-min'],
    queryFn: async () => {
      const { data } = await api.get<{ products: Product[] }>('/admin/products');
      return data.products;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setType('single_select');
    setLabel('');
    setDescription('');
    setRequired(false);
    setEnabled(true);
    setExtraCharge(0);
    setDisplayOrder((custQuery.data?.length || 0) + 1);
    setChoices([{ label: 'Option 1', value: 'option-1', extraCharge: 0, active: true }]);
    setApplicableCategories([]);
    setApplicableProducts([]);
    setModalOpen(true);
  };

  const openEdit = (opt: CustomizationOption) => {
    setEditing(opt);
    setType(opt.type);
    setLabel(opt.label);
    setDescription(opt.description || '');
    setRequired(opt.required);
    setEnabled(opt.enabled);
    setExtraCharge(opt.extraCharge || 0);
    setDisplayOrder(opt.displayOrder || 0);
    setChoices(opt.choices || []);
    setApplicableCategories(
      (opt.applicableCategories || []).map((c) => (typeof c === 'object' ? c._id : c))
    );
    setApplicableProducts(
      (opt.applicableProducts || []).map((p) => (typeof p === 'object' ? p._id : p))
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        type,
        label: label.trim(),
        description: description.trim(),
        required,
        enabled,
        extraCharge: Number(extraCharge) || 0,
        displayOrder: Number(displayOrder) || 0,
        choices:
          type === 'notes' || type === 'special_instructions' || type === 'text'
            ? []
            : choices.map((c) => ({
                label: c.label.trim(),
                value: c.value.trim() || c.label.trim().toLowerCase().replace(/\s+/g, '-'),
                extraCharge: Number(c.extraCharge) || 0,
                active: c.active !== false,
              })),
        applicableCategories,
        applicableProducts,
      };

      if (editing) {
        await api.put(`/admin/customizations/${editing._id}`, payload);
        showToast('Customization option updated', 'success');
      } else {
        await api.post('/admin/customizations', payload);
        showToast('Customization option created', 'success');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-customizations'] });
      setModalOpen(false);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      await api.delete(`/admin/customizations/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-customizations'] });
      showToast('Customization deleted', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const isTextType = type === 'notes' || type === 'special_instructions' || type === 'text';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Customization Management
          </h1>
          <p className="text-sm text-ink-600">
            Configure spice levels, oil options, extra ingredients, extra charges, and per-category or per-product availability.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4" /> Add Customization
        </Button>
      </div>

      {custQuery.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : custQuery.isError ? (
        <ErrorState
          message={getErrorMessage(custQuery.error)}
          onRetry={() => custQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(custQuery.data || []).map((opt) => (
            <div
              key={opt._id}
              className="rounded-card bg-white border border-maroon-700/10 p-5 shadow-warm-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-lg font-bold text-maroon-700">
                      {opt.label}
                    </h3>
                    <span
                      className={`rounded-pill px-2 py-0.5 text-[11px] font-semibold ${
                        opt.enabled
                          ? 'bg-leaf-700/15 text-leaf-700'
                          : 'bg-ink-600/15 text-ink-600'
                      }`}
                    >
                      {opt.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                    {opt.required && (
                      <span className="rounded-pill bg-nonveg-600/10 text-nonveg-600 px-2 py-0.5 text-[11px] font-semibold">
                        Required
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-600 mt-0.5">Type: {opt.type}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(opt)}>
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(opt._id, opt.label)}
                    className="text-nonveg-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {opt.choices?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {opt.choices.map((c, idx) => (
                    <span
                      key={idx}
                      className="text-xs rounded-pill bg-cream-100 border border-maroon-700/15 px-2.5 py-1"
                    >
                      {c.label} {c.extraCharge > 0 ? `(+${formatINR(c.extraCharge)})` : ''}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-ink-600">
                Applies to:{' '}
                {opt.applicableCategories?.length === 0 && opt.applicableProducts?.length === 0
                  ? 'All Products'
                  : `${opt.applicableCategories?.length || 0} category(s), ${
                      opt.applicableProducts?.length || 0
                    } product(s)`}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customization Option' : 'New Customization Option'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Label *</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Option Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CustomizationOption['type'])}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              >
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Helper Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>

          {!isTextType ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Choices &amp; Extra Charges</label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setChoices((prev) => [
                      ...prev,
                      { label: '', value: '', extraCharge: 0, active: true },
                    ])
                  }
                >
                  <Plus className="w-3.5 h-3.5" /> Add Choice
                </Button>
              </div>
              {choices.map((c, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Choice label"
                    value={c.label}
                    onChange={(e) =>
                      setChoices((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                label: e.target.value,
                                value: e.target.value.toLowerCase().replace(/\s+/g, '-'),
                              }
                            : item
                        )
                      )
                    }
                    className="col-span-6 rounded-btn border border-maroon-700/20 bg-cream-50 px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Extra ₹"
                    value={c.extraCharge}
                    onChange={(e) =>
                      setChoices((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, extraCharge: Number(e.target.value) } : item
                        )
                      )
                    }
                    className="col-span-4 rounded-btn border border-maroon-700/20 bg-cream-50 px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-2 text-nonveg-600 p-1.5 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold mb-1">Flat Extra Charge (₹)</label>
              <input
                type="number"
                min={0}
                value={extraCharge}
                onChange={(e) => setExtraCharge(Number(e.target.value))}
                className="w-32 rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-maroon-700/10">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Limit to Categories (leave unchecked for All)
              </label>
              <div className="max-h-32 overflow-y-auto space-y-1 rounded-btn border border-maroon-700/15 p-2 text-xs">
                {(catQuery.data || []).map((c) => (
                  <label key={c._id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={applicableCategories.includes(c._id)}
                      onChange={(e) =>
                        setApplicableCategories((prev) =>
                          e.target.checked
                            ? [...prev, c._id]
                            : prev.filter((id) => id !== c._id)
                        )
                      }
                      className="accent-maroon-700"
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Limit to Specific Products (optional)
              </label>
              <div className="max-h-32 overflow-y-auto space-y-1 rounded-btn border border-maroon-700/15 p-2 text-xs">
                {(prodQuery.data || []).map((p) => (
                  <label key={p._id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={applicableProducts.includes(p._id)}
                      onChange={(e) =>
                        setApplicableProducts((prev) =>
                          e.target.checked
                            ? [...prev, p._id]
                            : prev.filter((id) => id !== p._id)
                        )
                      }
                      className="accent-maroon-700"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="w-4 h-4 accent-maroon-700"
              />
              Enabled
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="w-4 h-4 accent-maroon-700"
              />
              Required selection
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Option
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
