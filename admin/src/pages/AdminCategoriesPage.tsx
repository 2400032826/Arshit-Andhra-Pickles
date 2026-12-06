import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, Power } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Category } from '../types';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

const ICONS = ['jar', 'leaf', 'flame', 'sun', 'sparkles', 'heart', 'utensils', 'fish', 'waves'];

export const AdminCategoriesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [iconName, setIconName] = useState('jar');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const catQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const { data } = await api.get<{ categories: Category[] }>('/admin/categories');
      return data.categories;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setIconName('jar');
    setDisplayOrder((catQuery.data?.length || 0) + 1);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setIconName(cat.iconName || 'jar');
    setDisplayOrder(cat.displayOrder || 0);
    setActive(cat.active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim(),
        iconName,
        displayOrder: Number(displayOrder) || 0,
        active,
      };
      if (editing) {
        await api.put(`/admin/categories/${editing._id}`, payload);
        showToast('Category updated', 'success');
      } else {
        await api.post('/admin/categories', payload);
        showToast('Category created', 'success');
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      setModalOpen(false);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await api.patch(`/admin/categories/${id}/toggle`);
      await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      showToast('Category visibility updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id: string, catName: string) => {
    if (!window.confirm(`Delete category "${catName}"?`)) return;
    try {
      await api.delete(`/admin/categories/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      showToast('Category deleted', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Categories Management
          </h1>
          <p className="text-sm text-ink-600">
            Only active categories appear on the storefront category strip and shop filters.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="w-4 h-4" /> Add Category
        </Button>
      </div>

      {catQuery.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : catQuery.isError ? (
        <ErrorState
          message={getErrorMessage(catQuery.error)}
          onRetry={() => catQuery.refetch()}
        />
      ) : (
        <div className="rounded-card bg-white border border-maroon-700/10 shadow-warm-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream-100/70 text-xs text-ink-600 uppercase">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Slug</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {(catQuery.data || []).map((cat) => (
                  <tr key={cat._id} className="hover:bg-cream-50/70">
                    <td className="py-3 px-4 font-medium">{cat.displayOrder}</td>
                    <td className="py-3 px-4 font-semibold text-maroon-700">{cat.name}</td>
                    <td className="py-3 px-4 text-xs text-ink-600">{cat.slug}</td>
                    <td className="py-3 px-4 text-xs text-ink-600 max-w-xs truncate">
                      {cat.description}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block rounded-pill px-2.5 py-0.5 text-xs font-semibold ${
                          cat.active
                            ? 'bg-leaf-700/15 text-leaf-700'
                            : 'bg-ink-600/15 text-ink-600'
                        }`}
                      >
                        {cat.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(cat)}>
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleToggle(cat._id)}>
                        <Power className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(cat._id, cat.name)}
                        className="text-nonveg-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Slug (optional)</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="auto-generated from name"
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Icon</label>
              <select
                value={iconName}
                onChange={(e) => setIconName(e.target.value)}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              >
                {ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Display Order</label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-maroon-700"
            />
            Active on storefront
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
