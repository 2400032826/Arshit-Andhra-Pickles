import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Edit2, Trash2, Power, Image as ImageIcon } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { Category, Product } from '../types';
import { formatINR, optimizeImageUrl } from '../lib/utils';
import { Button } from '../components/ui/Button';
import { FoodTypeBadge } from '../components/ui/VegBadge';
import { ErrorState } from '../components/ui/ErrorState';
import { useToast } from '../context/ToastContext';

export const AdminProductsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [foodType, setFoodType] = useState('ALL');

  const productsQuery = useQuery({
    queryKey: ['admin-products', search, foodType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (foodType !== 'ALL') params.set('foodType', foodType);
      const { data } = await api.get<{ products: Product[] }>(`/admin/products?${params.toString()}`);
      return data.products;
    },
  });

  const handleToggle = async (id: string) => {
    try {
      await api.patch(`/admin/products/${id}/toggle`);
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      showToast('Product status updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" permanently?`)) return;
    try {
      await api.delete(`/admin/products/${id}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      showToast('Product deleted', 'info');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-maroon-700">
            Pickle Catalog
          </h1>
          <p className="text-sm text-ink-600">
            Manage products, pack-size prices, Cloudinary photos, and best sellers.
          </p>
        </div>
        <Link to="/products/new">
          <Button variant="primary" size="sm">
            <Plus className="w-4 h-4" /> Add New Pickle
          </Button>
        </Link>
      </div>

      <div className="rounded-card bg-white border border-maroon-700/10 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 pl-9 pr-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
          />
        </div>
        <select
          value={foodType}
          onChange={(e) => setFoodType(e.target.value)}
          className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm"
        >
          <option value="ALL">All Types (Veg & Non-Veg)</option>
          <option value="VEG">VEG Only</option>
          <option value="NON-VEG">NON-VEG Only</option>
        </select>
      </div>

      {productsQuery.isLoading ? (
        <div className="h-64 rounded-card skeleton-shimmer" />
      ) : productsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(productsQuery.error)}
          onRetry={() => productsQuery.refetch()}
        />
      ) : productsQuery.data && productsQuery.data.length > 0 ? (
        <div className="rounded-card bg-white border border-maroon-700/10 shadow-warm-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream-100/70 text-xs text-ink-600 uppercase">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Packs &amp; Pricing</th>
                  <th className="py-3 px-4">Tags</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon-700/10">
                {productsQuery.data.map((p) => {
                  const cat = typeof p.category === 'object' ? (p.category as Category) : null;
                  const thumb = p.images?.[0]?.url;
                  return (
                    <tr key={p._id} className="hover:bg-cream-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={optimizeImageUrl(thumb, 150)}
                              alt={p.name}
                              className="w-12 h-12 rounded-btn object-cover bg-cream-100 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-btn bg-cream-100 text-maroon-700/40 flex items-center justify-center shrink-0">
                              <ImageIcon className="w-5 h-5" />
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <FoodTypeBadge foodType={p.foodType} compact />
                            <span className="font-semibold text-ink-900">{p.name}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-600">{cat?.name || '—'}</td>
                      <td className="py-3 px-4 text-xs">
                        {p.packSizes.map((pk) => (
                          <div key={pk.label}>
                            <strong>{pk.label}:</strong> {formatINR(pk.offerPrice)}{' '}
                            {pk.originalPrice > pk.offerPrice && (
                              <span className="line-through text-ink-600">
                                {formatINR(pk.originalPrice)}
                              </span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 text-xs space-x-1">
                        {p.bestSeller && (
                          <span className="rounded-pill bg-gold-500/25 text-maroon-900 px-2 py-0.5 font-semibold">
                            Best Seller
                          </span>
                        )}
                        {p.featured && (
                          <span className="rounded-pill bg-maroon-700/10 text-maroon-700 px-2 py-0.5 font-semibold">
                            Featured
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded-pill px-2.5 py-0.5 text-xs font-semibold ${
                            p.active
                              ? 'bg-leaf-700/15 text-leaf-700'
                              : 'bg-ink-600/15 text-ink-600'
                          }`}
                        >
                          {p.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <Link to={`/products/${p._id}/edit`}>
                          <Button variant="ghost" size="sm" aria-label={`Edit ${p.name}`}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggle(p._id)}
                          aria-label={`Toggle active status for ${p.name}`}
                        >
                          <Power className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(p._id, p.name)}
                          aria-label={`Delete ${p.name}`}
                          className="text-nonveg-600 hover:bg-nonveg-600/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-card bg-white border border-maroon-700/10 p-10 text-center text-sm text-ink-600">
          No products added yet. Click &ldquo;Add New Pickle&rdquo; to publish your first pickle.
        </div>
      )}
    </div>
  );
};
