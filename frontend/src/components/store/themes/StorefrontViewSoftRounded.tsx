'use client';

import { storePath } from '@/lib/storePath';
import { centerCategoryTab } from '../centerCategoryTab';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ProductCard from '../ProductCard';
import { CheckCircle, Grid, ShoppingBag, ChevronDown } from 'lucide-react';
import { useCartStore } from '@/lib/store/useCartStore';
import { appendThemeParams, getBrandTextProps, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';
import StoreBannerCarousel from '@/components/store/StoreBannerCarousel';
import FreeDeliveryBanner from '@/components/store/FreeDeliveryBanner';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { getStoreBannerUrls } from '@/lib/storeBanners';

function SoftRoundedToast({ message, visible, primaryColor }: { message: string; visible: boolean; primaryColor: string }) {
  return (
    <div
      className={`fixed top-5 left-1/2 -translate-x-1/2 w-max max-w-sm z-[200] flex items-center gap-2 bg-white dark:bg-[#14171F] border border-gray-200 dark:border-white/15 px-4 py-2.5 rounded-full text-xs font-semibold text-gray-900 dark:text-white transition-all duration-200 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
      }`}
    >
      <CheckCircle size={15} style={{ color: primaryColor || '#111111' }} />
      <span className="truncate">{message}</span>
    </div>
  );
}

export default function StorefrontViewSoftRounded({
  params,
  viewMode = 'home',
  categorySlug,
  initialProducts = null,
  initialCategories = null,
  initialStore = null,
}: {
  params: { locale: string; slug: string };
  viewMode?: 'home' | 'catalog' | 'promotions' | 'categories';
  categorySlug?: string;
  initialProducts?: any[] | null;
  initialCategories?: any[] | null;
  initialStore?: any | null;
}) {
  const isKm = params.locale === 'km';
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  const [products, setProducts] = useState<any[]>(initialProducts || []);
  const [categories, setCategories] = useState<any[]>(initialCategories || []);
  const [storeId, setStoreId] = useState<string | null>(initialStore?._id || null);
  const [primaryColor, setPrimaryColor] = useState(
    searchParams?.get('color') || initialStore?.branding?.primaryColor || '#111111'
  );
  const [bannerUrls, setBannerUrls] = useState<string[]>(getStoreBannerUrls(initialStore?.branding));
  const [storeName, setStoreName] = useState<string>(initialStore?.name || '');
  const [deliverySettings, setDeliverySettings] = useState<any>(initialStore?.deliverySettings || null);
  const categoryRow = useRef<HTMLElement>(null);
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>(categorySlug || 'All');
  const [allBestSellers, setAllBestSellers] = useState(false);
  const [sortOption, setSortOption] = useState<'newest' | 'best-seller' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'>('newest');
  const [visibleProductCount, setVisibleProductCount] = useState(24);
  const [loading, setLoading] = useState(initialProducts === null);
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: '', visible: false });

  const items = useCartStore((state) => state.items);
  const getTotalPrice = useCartStore((state) => state.getTotalPrice);
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen);

  useEffect(() => {
    setActiveCategorySlug(categorySlug || 'All');
  }, [categorySlug]);

  useEffect(() => {
    const active = categoryRow.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (active) centerCategoryTab(active);
  }, [activeCategorySlug, categories, products, viewMode]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setVisibleProductCount(24);
  }, [activeCategorySlug, sortOption, viewMode]);

  useEffect(() => {
    const colorParam = searchParams?.get('color');
    if (colorParam) setPrimaryColor(colorParam);
  }, [searchParams]);

  useEffect(() => {
    if (initialProducts !== null && initialStore !== null) return;
    const fetchData = async () => {
      setLoading(true);
      try {
        const storeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${params.slug}`);
        if (!storeRes.ok) throw new Error('Store not found');
        const store = await storeRes.json();
        setStoreId(store._id);
        setStoreName(store.name || '');
        setDeliverySettings(store.deliverySettings || null);
        if (!searchParams?.get('color')) {
          setPrimaryColor(store.branding?.primaryColor || '#111111');
        }
        setBannerUrls(getStoreBannerUrls(store.branding));

        const [prodRes, catRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/store/${store._id}?limit=1000&summary=1`),
          fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories/store/${store._id}`),
        ]);
        const prodData = await prodRes.json();
        const catData = await catRes.json();
        setProducts(prodData.products || []);
        setCategories(Array.isArray(catData) ? catData : []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [params.slug, initialProducts, initialStore, searchParams]);

  const showToast = () => {
    setToast({ message: isKm ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to bag!', visible: true });
    setTimeout(() => setToast((t) => ({ ...t, visible: false })), 1500);
  };

  // Category matching including child categories
  const filteredByCategory = products.filter((p) => {
    if (activeCategorySlug === 'All') return true;
    const activeCatObj = categories.find((c) => c.slug === activeCategorySlug);
    if (!activeCatObj) return false;
    const childCatIds = categories.filter((c) => c.parentCategory === activeCatObj._id).map((c) => String(c._id));
    const pCatId = String(p.category?._id ?? p.category);
    return pCatId === String(activeCatObj._id) || childCatIds.includes(pCatId);
  });

  const bestSellers = filteredByCategory.filter((p) => p.isBestSeller);
  const newArrivals = [...filteredByCategory].reverse().slice(0, 8);
  const catalogBase = viewMode === 'promotions'
    ? filteredByCategory.filter(p => Number(p.discountPercentage) > 0)
    : filteredByCategory;
  const displayCatalog = [...catalogBase].sort((a, b) => {
      switch (sortOption) {
        case 'price-asc':
          return Number(a.price || 0) - Number(b.price || 0);
        case 'price-desc':
          return Number(b.price || 0) - Number(a.price || 0);
        case 'name-asc':
          return String(a.title || '').localeCompare(String(b.title || ''));
        case 'name-desc':
          return String(b.title || '').localeCompare(String(a.title || ''));
        case 'best-seller':
          return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
        case 'newest':
        default: {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        }
      }
    });
  const visibleCatalog = displayCatalog.slice(0, visibleProductCount);

  const parentCategories = categories
    .filter((cat) => !cat.parentCategory)
    .filter((cat) => {
      const subCatIds = categories.filter((c) => c.parentCategory === cat._id).map((c) => String(c._id));
      return products.some((p) => {
        const pCat = String(p.category?._id ?? p.category);
        return pCat === String(cat._id) || subCatIds.includes(pCat);
      });
    });

  const totalItems = mounted ? items.reduce((sum, i) => sum + i.quantity, 0) : 0;
  const totalPrice = mounted ? getTotalPrice() : 0;
  const brandText = getBrandTextProps(primaryColor);
  const contrastText = getContrastTextColor(primaryColor);
  const selectedCategory = categories.find((cat) => cat.slug === activeCategorySlug);

  return (
    <div className={`bg-white dark:bg-[#0D0F14] min-h-screen ${totalItems > 0 ? 'pb-24' : 'pb-24 md:pb-12'}`}>
      <SoftRoundedToast message={toast.message} visible={toast.visible} primaryColor={primaryColor} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-7 space-y-8 lg:space-y-10">
        {/* Hero Section: Large Rounded-Corner Promotional Banner Carousel + Centered Pagination Dots */}
        {viewMode === 'home' && !categorySlug && activeCategorySlug === 'All' && bannerUrls.length > 0 && (
          <StoreBannerCarousel
            images={bannerUrls}
            wrapperClassName="space-y-3"
            containerClassName="relative w-full h-[180px] sm:h-[250px] md:h-[320px] lg:h-[380px] xl:h-[420px] rounded-[20px] lg:rounded-[24px] border border-gray-200/80 dark:border-white/10 overflow-hidden bg-gray-100 dark:bg-white/[0.04]"
            imageClassName="h-full w-full object-cover object-center"
            activeDotColor={primaryColor}
          />
        )}

        {/* Horizontal Scrollable Row of Circular Category Avatars */}
        {parentCategories.length > 0 && (viewMode === 'home' || viewMode === 'catalog' || viewMode === 'categories') && (
          <section ref={categoryRow} className="overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="flex items-start gap-4 sm:gap-5 md:gap-6 lg:gap-7 min-w-max py-1">
              <button
                type="button"
                aria-pressed={activeCategorySlug === 'All'}
                onClick={event => {
                  setActiveCategorySlug('All');
                  centerCategoryTab(event.currentTarget);
                }}
                className="flex flex-col items-center gap-2 w-16 md:w-20 shrink-0 group"
              >
                <div
                  className={`w-16 h-16 md:w-20 md:h-20 rounded-full border flex items-center justify-center transition-colors ${
                    activeCategorySlug === 'All'
                      ? 'border-transparent'
                      : 'bg-gray-50 dark:bg-white/[0.04] border-gray-200/80 dark:border-white/10 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-white/25'
                  }`}
                  style={activeCategorySlug === 'All' ? { backgroundColor: primaryColor, color: contrastText } : undefined}
                >
                  <Grid size={20} />
                </div>
                <span
                  className={`text-[11px] md:text-xs leading-tight text-center line-clamp-1 ${
                    activeCategorySlug === 'All' ? `font-bold ${brandText.className}` : 'font-medium text-gray-500 dark:text-gray-400'
                  }`}
                  style={activeCategorySlug === 'All' ? brandText.style : undefined}
                >
                  {isKm ? 'ទាំងអស់' : 'All'}
                </span>
              </button>

              {parentCategories.map((cat) => {
                const subCatIds = categories.filter((c) => c.parentCategory === cat._id).map((c) => String(c._id));
                const repProduct = products.find((p) => {
                  const pCat = String(p.category?._id ?? p.category);
                  return (pCat === String(cat._id) || subCatIds.includes(pCat)) && p.imageUrl;
                });
                const isActive = activeCategorySlug === cat.slug;
                const catLabel = isKm && cat.nameKm ? cat.nameKm : cat.name;

                return (
                  <button
                    key={cat._id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={event => {
                      setActiveCategorySlug(cat.slug);
                      centerCategoryTab(event.currentTarget);
                    }}
                    className="flex flex-col items-center gap-2 w-16 md:w-20 shrink-0 group"
                  >
                    <div
                      className={`w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden border-2 bg-gray-50 dark:bg-white/[0.04] flex items-center justify-center transition-colors ${
                        isActive ? '' : 'border-gray-200/80 dark:border-white/10 group-hover:border-gray-300 dark:group-hover:border-white/25'
                      }`}
                      style={isActive ? { borderColor: primaryColor } : undefined}
                    >
                      {repProduct?.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getOptimizedImageUrl(repProduct.imageUrl, 150)}
                          alt={catLabel}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-sm md:text-base font-bold text-gray-600 dark:text-gray-300">
                          {catLabel.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] md:text-xs leading-tight text-center line-clamp-1 w-full ${
                        isActive ? `font-bold ${brandText.className}` : 'font-medium text-gray-500 dark:text-gray-400'
                      }`}
                      style={isActive ? brandText.style : undefined}
                    >
                      {catLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Product Grids */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="animate-pulse space-y-2.5">
                <div className="aspect-square rounded-[18px] bg-gray-100 dark:bg-white/[0.05]" />
                <div className="h-4 w-3/4 rounded-full bg-gray-100 dark:bg-white/[0.05]" />
                <div className="h-4 w-1/3 rounded-full bg-gray-100 dark:bg-white/[0.05]" />
              </div>
            ))}
          </div>
        ) : viewMode !== 'home' || categorySlug || activeCategorySlug !== 'All' ? (
          <section className="space-y-5 lg:space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5">
              <div className="flex items-center justify-between md:justify-start gap-3">
                <h2 className={`text-xl sm:text-2xl font-bold ${brandText.className}`} style={brandText.style}>
                  {viewMode === 'promotions'
                    ? isKm
                      ? 'ទំនិញប្រូម៉ូសិន'
                      : 'Promotions'
                    : selectedCategory
                    ? (isKm && selectedCategory.nameKm ? selectedCategory.nameKm : selectedCategory.name)
                    : isKm
                    ? 'ផលិតផលទាំងអស់'
                    : 'All Products'}
                </h2>
                <span className="px-3 py-1 rounded-full border border-gray-200/80 dark:border-white/15 text-xs font-semibold text-gray-600 dark:text-gray-300 shrink-0">
                  {displayCatalog.length} {isKm ? 'មុខ' : 'items'}
                </span>
              </div>

              <div className="flex items-center justify-end w-full md:w-auto">
                <div className="relative w-full sm:w-48">
                  <select
                    value={sortOption}
                    onChange={(e) => setSortOption(e.target.value as any)}
                    aria-label={isKm ? 'តម្រៀប' : 'Sort'}
                    className="w-full appearance-none h-11 pl-4 pr-9 rounded-full border border-gray-200/80 dark:border-white/15 bg-white dark:bg-[#14171F] text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200 outline-none cursor-pointer"
                  >
                    <option value="newest">{isKm ? 'ថ្មីបំផុត' : 'Newest'}</option>
                    <option value="best-seller">{isKm ? 'លក់ដាច់' : 'Best sellers'}</option>
                    <option value="price-asc">{isKm ? 'តម្លៃ (ទាប → ខ្ពស់)' : 'Price: Low → High'}</option>
                    <option value="price-desc">{isKm ? 'តម្លៃ (ខ្ពស់ → ទាប)' : 'Price: High → Low'}</option>
                    <option value="name-asc">{isKm ? 'ឈ្មោះ (A-Z)' : 'Name (A-Z)'}</option>
                    <option value="name-desc">{isKm ? 'ឈ្មោះ (Z-A)' : 'Name (Z-A)'}</option>
                  </select>
                  <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {displayCatalog.length === 0 ? (
              <div className="py-16 text-center rounded-[20px] border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]">
                <p className="text-sm text-gray-500 dark:text-gray-400">{viewMode === 'promotions' ? (isKm ? 'មិនមានផលិតផលបញ្ចុះតម្លៃនៅពេលនេះទេ។' : 'No promotions right now.') : (isKm ? 'មិនមានផលិតផលទេ។' : 'No products found.')}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
                {visibleCatalog.map((product) => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    primaryColor={primaryColor}
                    themeStyle="soft-rounded"
                    onAddToCart={showToast}
                  />
                ))}
              </div>
            )}
            {displayCatalog.length > visibleProductCount && (
              <div className="mt-8 flex justify-center">
                <button type="button" onClick={() => setVisibleProductCount(count => Math.min(count + 24, displayCatalog.length))} className="px-5 py-3 rounded-full border border-gray-300 dark:border-white/20 text-sm font-semibold text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-white/5">
                  {isKm ? 'មើលបន្ថែម' : 'Load more'}
                </button>
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-10 lg:space-y-12">
            {bestSellers.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className={`text-xl lg:text-2xl font-bold tracking-tight ${brandText.className}`} style={brandText.style}>
                    {isKm ? 'លក់ដាច់បំផុត' : 'Best Sellers'}
                  </h2>
                  {bestSellers.length > 8 && (
                    <button type="button" aria-expanded={allBestSellers} onClick={() => setAllBestSellers(!allBestSellers)}
                      className="text-sm font-semibold hover:opacity-75 transition-opacity" style={{ color: primaryColor }}>
                      {allBestSellers ? (isKm ? 'បង្ហាញតិច' : 'Show less') : (isKm ? 'មើលទាំងអស់' : 'See all')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
                  {(allBestSellers ? bestSellers : bestSellers.slice(0, 8)).map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      primaryColor={primaryColor}
                      themeStyle="soft-rounded"
                      onAddToCart={showToast}
                    />
                  ))}
                </div>
              </section>
            )}

            {newArrivals.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className={`text-xl lg:text-2xl font-bold tracking-tight ${brandText.className}`} style={brandText.style}>
                    {isKm ? 'ទំនិញថ្មី' : 'Popular Items'}
                  </h2>
                  <Link
                    href={appendThemeParams(`/${params.locale}${storePath(params.slug)}/products`, searchParams)}
                    className="text-sm font-semibold hover:opacity-75 transition-opacity"
                    style={{ color: primaryColor }}
                  >
                    {isKm ? 'មើលទាំងអស់' : 'See all'}
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
                  {newArrivals.map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      primaryColor={primaryColor}
                      themeStyle="soft-rounded"
                      onAddToCart={showToast}
                    />
                  ))}
                </div>
              </section>
            )}

            <FreeDeliveryBanner
              deliverySettings={deliverySettings}
              locale={params.locale}
              primaryColor={primaryColor}
              themeStyle="soft-rounded"
            />
          </div>
        )}
      </div>

      {/* Sticky Bottom Bar: Full-width mobile pill; compact bottom-right floating pill on laptop when bag has items */}
      <div
        className={`fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:w-[340px] z-40 max-w-xl mx-auto md:mx-0 ${
          totalItems === 0 ? 'md:hidden' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="w-full h-14 px-5 rounded-full flex items-center justify-between transition-opacity hover:opacity-95 border border-black/10"
          style={{ backgroundColor: primaryColor || '#111111', color: contrastText }}
        >
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
              contrastText === '#111111' ? 'bg-black/10' : 'bg-white/20'
            }`}
          >
            {totalItems} {isKm ? 'មុខ' : totalItems === 1 ? 'item' : 'items'}
          </span>
          <span className="text-sm font-bold flex items-center gap-2">
            <ShoppingBag size={16} />
            {isKm ? 'មើលកន្ត្រក' : 'View Bag'}
          </span>
          <span className="text-sm font-bold">${totalPrice.toFixed(2)}</span>
        </button>
      </div>
    </div>
  );
}
