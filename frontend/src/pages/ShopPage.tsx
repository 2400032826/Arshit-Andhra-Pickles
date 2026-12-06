import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, Search, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';
import { Product } from '../types';
import { useStorefront } from '../context/StorefrontContext';
import { ProductCard, ProductCardSkeleton } from '../components/ui/ProductCard';
import { Button } from '../components/ui/Button';
import { Drawer } from '../components/ui/Drawer';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { CustomPickleModal } from '../components/cart/CustomPickleModal';

export const ShopPage: React.FC = () => {
  const { slug: routeCategorySlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, settings } = useStorefront();

  const [category, setCategory] = useState(routeCategorySlug || searchParams.get('category') || 'all');
  const [foodType, setFoodType] = useState<'ALL' | 'VEG' | 'NON-VEG'>(
    (searchParams.get('foodType') as 'VEG' | 'NON-VEG') || 'ALL'
  );
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [hasOffer, setHasOffer] = useState(searchParams.get('hasOffer') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'popular');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  useEffect(() => {
    if (routeCategorySlug) {
      setCategory(routeCategorySlug);
      setPage(1);
    } else if (!searchParams.get('category')) {
      setCategory('all');
    }
  }, [routeCategorySlug, searchParams]);

  useEffect(() => {
    const q = searchParams.get('search') || '';
    setSearch(q);
    setDebouncedSearch(q);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const activeCategoryObj = categories.find((c) => c.slug === category);

  const productsQuery = useQuery({
    queryKey: ['shop-products', category, foodType, minPrice, maxPrice, hasOffer, sort, debouncedSearch, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category && category !== 'all') params.set('category', category);
      if (foodType !== 'ALL') params.set('foodType', foodType);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (hasOffer) params.set('hasOffer', 'true');
      if (sort) params.set('sort', sort);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      params.set('page', String(page));
      params.set('limit', '12');

      const { data } = await api.get<{
        products: Product[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/products?${params.toString()}`);
      return data;
    },
  });

  const resetFilters = () => {
    setCategory(routeCategorySlug || 'all');
    setFoodType('ALL');
    setMinPrice('');
    setMaxPrice('');
    setHasOffer(false);
    setSort('popular');
    setSearch('');
    setPage(1);
    setSearchParams({});
  };

  const FilterControls = (
    <div className="space-y-6">
      {/* Category Filter */}
      <div>
        <h3 className="font-heading text-base font-bold text-maroon-700 mb-3">Categories</h3>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setPage(1);
            }}
            className={`w-full text-left px-3 py-2 rounded-btn text-sm transition-colors ${
              category === 'all'
                ? 'bg-maroon-700 text-cream-50 font-semibold'
                : 'text-ink-900 hover:bg-cream-100'
            }`}
          >
            All Pickles
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => {
                setCategory(cat.slug);
                setPage(1);
              }}
              className={`w-full text-left px-3 py-2 rounded-btn text-sm transition-colors ${
                category === cat.slug
                  ? 'bg-maroon-700 text-cream-50 font-semibold'
                  : 'text-ink-900 hover:bg-cream-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Veg / Non-Veg */}
      <div>
        <h3 className="font-heading text-base font-bold text-maroon-700 mb-3">Preference</h3>
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'VEG', 'NON-VEG'] as const).map((ft) => (
            <button
              key={ft}
              type="button"
              onClick={() => {
                setFoodType(ft);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-pill text-xs font-semibold border transition-colors ${
                foodType === ft
                  ? 'bg-maroon-700 text-cream-50 border-maroon-700'
                  : 'bg-cream-50 text-ink-900 border-maroon-700/20 hover:bg-cream-100'
              }`}
            >
              {ft === 'ALL' ? 'All' : ft}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="font-heading text-base font-bold text-maroon-700 mb-3">Price Range (₹)</h3>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 px-3 py-2 text-sm focus:border-maroon-700 focus:outline-none"
          />
        </div>
      </div>

      {/* Special Offers */}
      <div>
        <label className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-ink-900">
          <input
            type="checkbox"
            checked={hasOffer}
            onChange={(e) => {
              setHasOffer(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 accent-maroon-700 rounded"
          />
          Only Discounted Offers
        </label>
      </div>

      <Button variant="ghost" size="sm" fullWidth onClick={resetFilters}>
        <X className="w-4 h-4" /> Reset Filters
      </Button>
    </div>
  );

  return (
    <div className="max-w-container mx-auto px-4 sm:px-6 py-8 md:py-12">
      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/shop' },
          ...(activeCategoryObj ? [{ label: activeCategoryObj.name }] : []),
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
            {activeCategoryObj ? activeCategoryObj.name : 'All Homemade Andhra Pickles'}
          </h1>
          <p className="text-sm sm:text-base text-ink-600 mt-1.5 max-w-2xl">
            {activeCategoryObj?.description ||
              'Select your favourite pickle, choose your jar weight, and customise spice or oil to your taste.'}
          </p>
        </div>

        {settings.customPickleRequestEnabled && (
          <Button
            variant="gold"
            size="sm"
            onClick={() => setCustomModalOpen(true)}
            className="shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            Custom Pickle Request
          </Button>
        )}
      </div>

      {/* Top search & sort toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-7">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by pickle name or ingredient..."
            className="w-full rounded-btn border border-maroon-700/20 bg-cream-50 pl-10 pr-4 py-2.5 text-sm focus:border-maroon-700 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </Button>

          <select
            aria-label="Sort pickles"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="rounded-btn border border-maroon-700/20 bg-cream-50 px-3.5 py-2.5 text-sm font-medium text-ink-900 focus:border-maroon-700 focus:outline-none min-h-[44px] md:min-h-[40px]"
          >
            <option value="popular">Sort: Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="discount">Highest Discount</option>
            <option value="newest">Newest First</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-card bg-cream-100/70 border border-maroon-700/12 p-5">
            {FilterControls}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {productsQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : productsQuery.isError ? (
            <ErrorState
              message="We couldn't fetch pickles right now."
              onRetry={() => productsQuery.refetch()}
            />
          ) : productsQuery.data && productsQuery.data.products.length > 0 ? (
            <>
              <p className="text-xs text-ink-600 mb-4">
                Showing {productsQuery.data.products.length} of{' '}
                {productsQuery.data.pagination.total} pickle(s)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {productsQuery.data.products.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {productsQuery.data.pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="text-sm font-medium text-ink-900 px-3">
                    Page {page} of {productsQuery.data.pagination.totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= productsQuery.data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              title="No matching pickles found"
              description="Try clearing some filters or search terms, or request a custom homemade pickle batch."
              action={
                <div className="flex gap-3">
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Reset Filters
                  </Button>
                  {settings.customPickleRequestEnabled && (
                    <Button variant="primary" size="sm" onClick={() => setCustomModalOpen(true)}>
                      Custom Pickle
                    </Button>
                  )}
                </div>
              }
            />
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      <Drawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter Pickles"
        side="bottom"
        footer={
          <Button
            variant="primary"
            fullWidth
            onClick={() => setMobileFilterOpen(false)}
          >
            Apply Filters
          </Button>
        }
      >
        {FilterControls}
      </Drawer>

      <CustomPickleModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
      />
    </div>
  );
};
