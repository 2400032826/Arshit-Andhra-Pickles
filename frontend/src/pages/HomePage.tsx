import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Heart,
  Leaf,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Utensils,
  Waves,
  Fish,
  Package,
} from 'lucide-react';
import { api } from '../lib/api';
import { Product } from '../types';
import { useStorefront } from '../context/StorefrontContext';
import { Button } from '../components/ui/Button';
import { OrnamentalDivider } from '../components/ui/OrnamentalDivider';
import { ProductCard, ProductCardSkeleton } from '../components/ui/ProductCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Reveal } from '../components/ui/Reveal';
import { ProgressiveImage } from '../components/ui/ProgressiveImage';
import { CustomPickleModal } from '../components/cart/CustomPickleModal';
import { CompactHomeContactBlock } from '../components/contact/StoreContactSection';
import { LocalBusinessJsonLd } from '../components/contact/LocalBusinessJsonLd';
import { buildGenericWhatsAppUrl } from '../lib/utils';

const getCategoryIcon = (iconName?: string) => {
  switch (iconName) {
    case 'leaf':
      return Leaf;
    case 'flame':
      return Flame;
    case 'sun':
      return Sun;
    case 'sparkles':
      return Sparkles;
    case 'heart':
      return Heart;
    case 'utensils':
      return Utensils;
    case 'fish':
      return Fish;
    case 'waves':
      return Waves;
    default:
      return Package;
  }
};

const getWhyIcon = (iconName?: string) => {
  switch (iconName) {
    case 'book-open':
      return BookOpen;
    case 'award':
      return Award;
    case 'shield-check':
      return ShieldCheck;
    case 'message-circle':
      return MessageCircle;
    default:
      return Sparkles;
  }
};

export const HomePage: React.FC = () => {
  const { settings, categories } = useStorefront();
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const catalogQuery = useQuery({
    queryKey: ['products', 'home-summary'],
    queryFn: async () => {
      const [bestRes, allRes] = await Promise.all([
        api.get<{ products: Product[] }>('/products?bestSeller=true&limit=8'),
        api.get<{ products: Product[]; pagination: { total: number } }>('/products?limit=8'),
      ]);
      return {
        bestSellers: bestRes.data.products,
        allProducts: allRes.data.products,
        totalProducts: allRes.data.pagination?.total ?? allRes.data.products.length,
      };
    },
    staleTime: 60 * 1000,
  });

  const bestSellers = catalogQuery.data?.bestSellers || [];
  const allProducts = catalogQuery.data?.allProducts || [];
  const totalProducts = catalogQuery.data?.totalProducts || 0;
  const activeReviews = (settings.testimonials || []).filter((t) => t.active);
  const activeBanners = (settings.banners || []).filter((b) => b.active);
  const activeClaims = (settings.trustClaims || []).filter((c) => c.enabled);
  const activeWhy = (settings.whyChooseUs || []).filter((w) => w.enabled);

  return (
    <div>
      <LocalBusinessJsonLd settings={settings} />

      {/* 1. HERO SECTION (transparent fixed header overlaps top seamlessly) */}
      <section className="relative overflow-hidden bg-maroon-900 text-cream-50 heritage-pattern pt-16 md:pt-20">
        {settings.heroImageUrl && (
          <div className="absolute inset-0">
            <ProgressiveImage
              src={settings.heroImageUrl}
              alt="Traditional Andhra Pickles"
              width={1600}
              height={900}
              sizes="100vw"
              priority
              className="w-full h-full object-cover opacity-40"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-maroon-900 via-maroon-900/90 to-maroon-700/75" />

        <div className="relative max-w-container mx-auto px-4 sm:px-6 py-16 md:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-pill bg-gold-500/20 border border-gold-500/50 px-4 py-1.5 text-xs sm:text-sm font-medium text-gold-300">
              <span className="font-telugu">అసలైన ఆంధ్ర రుచులు</span>
              <span>•</span>
              <span>{settings.storeName}</span>
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[56px] font-bold text-cream-50 leading-[1.12]">
              {settings.heroTitle || settings.tagline}
            </h1>

            {settings.heroSubtitle && (
              <p className="text-base sm:text-lg text-cream-100/90 leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3.5 pt-1">
              <Link to="/shop">
                <Button variant="gold" size="lg" className="w-full sm:w-auto">
                  Shop Pickles
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a
                href={buildGenericWhatsAppUrl(settings.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button
                  variant="ghost"
                  size="lg"
                  className="w-full sm:w-auto border-2 border-gold-300 bg-maroon-900/40 !text-cream-50 hover:bg-gold-300 hover:!text-maroon-900"
                >
                  <MessageCircle className="w-5 h-5" />
                  Order on WhatsApp
                </Button>
              </a>
            </div>

            {activeClaims.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-3">
                {activeClaims.map((claim, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-pill bg-cream-50/10 backdrop-blur-sm border border-gold-300/30 px-3.5 py-1.5 text-xs font-medium text-cream-100"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-300" />
                    {claim.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. CATEGORY STRIP */}
      {categories.length > 0 && (
        <section className="py-12 md:py-16 bg-cream-100/60 border-b border-gold-500/20">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <Reveal>
              <div className="text-center mb-8">
                <h2 className="font-heading text-2xl sm:text-4xl font-bold text-maroon-700">
                  Explore by Pickle Variety
                </h2>
                <OrnamentalDivider />
              </div>
            </Reveal>

            <div className="flex gap-3.5 overflow-x-auto pb-3 snap-x">
              {categories.map((cat, idx) => {
                const Icon = getCategoryIcon(cat.iconName);
                return (
                  <Reveal key={cat._id} delayMs={Math.min(idx * 40, 240)}>
                    <Link
                      to={`/category/${cat.slug}`}
                      className="snap-start shrink-0 w-36 sm:w-40 block rounded-card bg-cream-50 border border-maroon-700/12 p-4 text-center shadow-warm-sm hover:shadow-warm hover:-translate-y-0.5 transition-all group"
                    >
                      <div className="w-12 h-12 mx-auto rounded-full bg-maroon-700/10 text-maroon-700 flex items-center justify-center mb-3 group-hover:bg-maroon-700 group-hover:text-cream-50 transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-semibold text-ink-900 line-clamp-1 block">
                        {cat.name}
                      </span>
                    </Link>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. BEST SELLERS / COMING SOON */}
      {catalogQuery.isLoading ? (
        <section className="py-16 md:py-24">
          <div className="max-w-container mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </section>
      ) : catalogQuery.isError ? (
        <section className="py-16">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <ErrorState
              message="Could not load our pickle collection right now."
              onRetry={() => catalogQuery.refetch()}
            />
          </div>
        </section>
      ) : totalProducts === 0 ? (
        <section className="py-16 md:py-24">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <EmptyState
              title="Products coming soon"
              description="Our kitchen is preparing fresh batches of traditional Andhra pickles. Check back shortly or reach out on WhatsApp for enquiries."
              action={
                <a
                  href={buildGenericWhatsAppUrl(settings.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="primary">
                    <MessageCircle className="w-4 h-4" />
                    Enquire on WhatsApp
                  </Button>
                </a>
              }
            />
          </div>
        </section>
      ) : (
        (bestSellers.length > 0 || allProducts.length > 0) && (
          <section className="py-16 md:py-24">
            <div className="max-w-container mx-auto px-4 sm:px-6">
              <Reveal>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
                      {bestSellers.length > 0 ? 'Best Sellers' : 'Fresh From Our Kitchen'}
                    </h2>
                    <OrnamentalDivider className="!justify-start" />
                    <p className="text-sm sm:text-base text-ink-600">
                      Choose your preferred jar size and spice level — packed fresh to order.
                    </p>
                  </div>
                  <Link to="/shop" className="shrink-0">
                    <Button variant="secondary" size="sm">
                      View All Pickles <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </Reveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {(bestSellers.length > 0 ? bestSellers : allProducts).map((product, idx) => (
                  <Reveal key={product._id} delayMs={Math.min(idx * 50, 200)}>
                    <ProductCard product={product} />
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        )
      )}

      {/* 4. SPECIAL OFFERS BANNERS */}
      {activeBanners.length > 0 && (
        <section className="py-14 md:py-20 bg-cream-100/70 border-y border-gold-500/20">
          <div className="max-w-container mx-auto px-4 sm:px-6 space-y-8">
            <Reveal>
              <div className="text-center">
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
                  Special Offers
                </h2>
                <OrnamentalDivider />
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeBanners.map((banner, idx) => (
                <Reveal key={banner._id || idx} delayMs={idx * 60}>
                  <div className="relative overflow-hidden rounded-card bg-maroon-900 text-cream-50 p-7 sm:p-8 flex flex-col justify-between min-h-[220px] shadow-warm">
                    {banner.imageUrl && (
                      <div className="absolute inset-0">
                        <ProgressiveImage
                          src={banner.imageUrl}
                          alt={banner.title}
                          width={900}
                          height={450}
                          className="w-full h-full object-cover opacity-25"
                        />
                      </div>
                    )}
                    <div className="relative z-10 space-y-3">
                      {banner.badgeText && (
                        <span className="inline-block rounded-pill bg-gold-500 text-maroon-900 px-3 py-0.5 text-xs font-bold uppercase tracking-wide">
                          {banner.badgeText}
                        </span>
                      )}
                      <h3 className="font-heading text-2xl font-bold text-cream-50">
                        {banner.title}
                      </h3>
                      <p className="text-sm text-cream-100/85 max-w-md">{banner.subtitle}</p>
                    </div>
                    <div className="relative z-10 pt-5">
                      <Link to={banner.ctaLink || '/shop'}>
                        <Button variant="gold" size="sm">
                          {banner.ctaText || 'Shop Now'} <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CUSTOM PICKLE REQUEST CTA */}
      {settings.customPickleRequestEnabled && (
        <section className="py-12">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <Reveal>
              <div className="rounded-card bg-cream-100/75 border-2 border-gold-500/45 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-warm">
                <div className="space-y-2 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-maroon-700">
                    <Sparkles className="w-4 h-4 text-gold-500" />
                    Made Just For Your Family
                  </span>
                  <h2 className="font-heading text-2xl font-bold text-ink-900">
                    Looking for a Custom Homemade Pickle?
                  </h2>
                  <p className="text-sm text-ink-600">
                    Request a custom batch tailored to your preferred ingredients, oil, spice level, or dietary preference.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => setCustomModalOpen(true)}
                  className="shrink-0 w-full md:w-auto"
                >
                  Request Custom Pickle
                </Button>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* 5. ABOUT PREVIEW */}
      {(settings.aboutStory.body || settings.aboutStory.highlights?.length > 0) && (
        <section className="py-16 md:py-24">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <Reveal>
              <div
                className={`grid grid-cols-1 ${
                  settings.aboutStory.imageUrl
                    ? 'lg:grid-cols-2 gap-10 lg:gap-14 items-center'
                    : ''
                }`}
              >
                {settings.aboutStory.imageUrl && (
                  <div className="relative rounded-card overflow-hidden shadow-warm-lg border border-gold-500/30 aspect-[4/3]">
                    <ProgressiveImage
                      src={settings.aboutStory.imageUrl}
                      alt="Traditional Andhra Pickle Kitchen"
                      width={900}
                      height={675}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="space-y-5 max-w-2xl">
                  <span className="text-xs font-bold uppercase tracking-widest text-maroon-700">
                    Our Culinary Heritage
                  </span>
                  <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
                    {settings.aboutStory.headline}
                  </h2>
                  <OrnamentalDivider className="!justify-start" />
                  {settings.aboutStory.body && (
                    <p className="text-base text-ink-600 leading-relaxed">
                      {settings.aboutStory.body}
                    </p>
                  )}
                  {settings.aboutStory.highlights?.length > 0 && (
                    <ul className="space-y-2.5 pt-1">
                      {settings.aboutStory.highlights.map((h, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm font-medium text-ink-900"
                        >
                          <CheckCircle2 className="w-5 h-5 text-leaf-700 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="pt-2">
                    <Link to="/about">
                      <Button variant="secondary">Read Our Story</Button>
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* 6. WHY CHOOSE US */}
      {activeWhy.length > 0 && (
        <section className="py-16 md:py-20 bg-cream-100/60 border-t border-gold-500/20">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <Reveal>
              <div className="text-center mb-12">
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
                  Why Families Choose {settings.storeName}
                </h2>
                <OrnamentalDivider />
              </div>
            </Reveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {activeWhy.map((item, idx) => {
                const Icon = getWhyIcon(item.icon);
                return (
                  <Reveal key={idx} delayMs={idx * 60}>
                    <div className="h-full rounded-card bg-cream-50 border border-maroon-700/10 p-6 shadow-warm-sm">
                      <div className="w-12 h-12 rounded-btn bg-maroon-700/10 text-maroon-700 flex items-center justify-center mb-4">
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="font-heading text-xl font-semibold text-ink-900 mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-ink-600 leading-relaxed">{item.description}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 7. TESTIMONIALS (genuine admin-entered only) */}
      {activeReviews.length > 0 && (
        <section className="py-16 md:py-20">
          <div className="max-w-container mx-auto px-4 sm:px-6">
            <Reveal>
              <div className="text-center mb-10">
                <h2 className="font-heading text-3xl sm:text-4xl font-bold text-maroon-700">
                  Customer Reviews
                </h2>
                <OrnamentalDivider />
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeReviews.map((review, idx) => (
                <Reveal key={review._id || idx} delayMs={idx * 60}>
                  <div className="h-full rounded-card bg-cream-100/70 border border-gold-500/25 p-6 shadow-warm-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 mb-3">
                        {Array.from({ length: review.rating }).map((_, s) => (
                          <Star key={s} className="w-4 h-4 text-gold-500 fill-gold-500" />
                        ))}
                      </div>
                      <p className="text-sm text-ink-900 leading-relaxed italic">
                        &ldquo;{review.comment}&rdquo;
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-maroon-700/10">
                      <p className="font-semibold text-sm text-maroon-700">
                        {review.customerName}
                      </p>
                      {review.location && (
                        <p className="text-xs text-ink-600">{review.location}</p>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. COMPACT CONTACT BLOCK */}
      <CompactHomeContactBlock />

      <CustomPickleModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
      />
    </div>
  );
};
