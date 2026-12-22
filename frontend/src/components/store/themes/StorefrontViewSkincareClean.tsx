'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { CheckCircle, ArrowRight, Search, ArrowUpDown, ChevronDown, LayoutGrid, Tag } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams, usePathname } from 'next/navigation';
import { getDiscountedPrice } from '@/lib/productPricing';
import CatalogFilterDrawer, { emptyFilters, productBrands } from './CatalogFilterDrawer';
import ProductCard from '@/components/store/ProductCard';
import StoreBannerCarousel from '@/components/store/StoreBannerCarousel';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { getStoreBannerUrls } from '@/lib/storeBanners';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';

// --- Toast Component ---
function AddToCartToast({ message, visible }: { message: string; visible: boolean }) {
  return (
    <div
      className={`fixed top-4 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-max md:max-w-sm z-[200] flex items-center gap-2 bg-black dark:bg-white text-white dark:text-black px-4 py-2.5 rounded-xl shadow-2xl text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
      }`}
    >
      <CheckCircle size={16} strokeWidth={2.5} className="shrink-0" />
      <span className="truncate">{message}</span>
    </div>
  );
}

// --- In-Memory Cache for SPA Navigation ---
const storeCache: Record<string, any> = {};

// --- Shared Storefront View ---
export default function StorefrontViewSkincareClean({
  params,
  categorySlug,
  viewMode = 'home',
  initialProducts,
  initialCategories,
  initialStore
}: {
  params: { locale: string; slug: string },
  categorySlug?: string,
  viewMode?: 'home' | 'catalog' | 'promotions' | 'categories',
  initialProducts?: any[],
  initialCategories?: any[],
  initialStore?: any
}) {
  const searchParams = useSearchParams();
  const previewTheme = searchParams.get('theme');
  const previewColor = searchParams.get('color');

  const promotions = viewMode === 'promotions';
  const cacheKey = `${promotions ? "promotions:" : ""}${params.slug}-${previewTheme || ''}-${previewColor || ''}`;
  const cached = storeCache[cacheKey];

  const [products, setProducts] = useState<any[]>(initialProducts || cached?.products || []);
  const [categories, setCategories] = useState<any[]>(initialCategories || cached?.categories || []);
  // We determine active category by the slug, or 'All'
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>(categorySlug || 'All');
  const [loading, setLoading] = useState(!initialProducts && !cached);
  const categoryTabsRef = useRef<HTMLDivElement | null>(null);
  const [primaryColor, setPrimaryColor] = useState<string>(previewColor || initialStore?.branding?.primaryColor || cached?.primaryColor || '#111111');
  const themeStyle = 'skincare-clean';
  const [bannerUrls, setBannerUrls] = useState<string[]>(
    initialStore
      ? getStoreBannerUrls(initialStore.branding)
      : getStoreBannerUrls(cached ? { bannerUrls: cached.bannerUrls, bannerUrl: cached.bannerUrl } : null)
  );
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: '', visible: false });
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState(emptyFilters);
  const brands = useMemo(() => Array.from(new Set(products.flatMap(productBrands))).sort((a,b) => a.localeCompare(b)), [products]);
  const sortOption = searchParams.get('sort') || '';
  const setSortOption = (value: string) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set('sort', value);
    else url.searchParams.delete('sort');
    window.history.replaceState(null, '', url);
  };
  const [visibleProductCount, setVisibleProductCount] = useState(24);
  const isKm = params.locale === 'km';

  const centerCategoryTab = useCallback((element: HTMLElement) => {
    const scrollContainer = element.closest('.overflow-x-auto');
    if (!(scrollContainer instanceof HTMLElement)) return;

    const elementRect = element.getBoundingClientRect();
    const containerRect = scrollContainer.getBoundingClientRect();
    const left = scrollContainer.scrollLeft
      + elementRect.left
      - containerRect.left
      - (containerRect.width - elementRect.width) / 2;

    scrollContainer.scrollTo({ left, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    setActiveCategorySlug(categorySlug || 'All');
  }, [categorySlug]);

  useEffect(() => {
    setVisibleProductCount(24);
  }, [activeCategorySlug, sortOption, viewMode, search, applied]);

  // Auto-scroll active category tab to the center
  useEffect(() => {
    if (categoryTabsRef.current) {
      const activeTabs = categoryTabsRef.current.querySelectorAll<HTMLElement>('[data-category-active="true"]');
      activeTabs.forEach(centerCategoryTab);
    }
  }, [activeCategorySlug, categories, centerCategoryTab]);

  useEffect(() => {
    if (initialProducts && initialCategories && initialStore && !storeCache[cacheKey]) {
      storeCache[cacheKey] = {
        products: initialProducts,
        categories: initialCategories,
        primaryColor: initialStore.branding?.primaryColor || '#111111',
        themeStyle: initialStore.branding?.themeStyle || 'default',
        bannerUrls: getStoreBannerUrls(initialStore.branding),
        bannerUrl: initialStore.branding?.bannerUrl || null
      };
    }
  }, [initialProducts, initialCategories, initialStore, cacheKey]);

  useEffect(() => {
    if (initialProducts && initialCategories && initialStore) {
      setLoading(false);
      return;
    }

    const loadProducts = async () => {
      try {
        const storeRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${params.slug}`);
        if (!storeRes.ok) throw new Error('Store not found');
        const store = await storeRes.json();

        const pColor = previewColor || store.branding?.primaryColor || '#111111';
        const bUrls = getStoreBannerUrls(store.branding);

        setPrimaryColor(pColor);
        setBannerUrls(bUrls);

        const url = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') +
          '/api/products/store/' + store._id + '?limit=1000&summary=1';
        const loadedProducts = [];
        for (let page = 1; ; page++) {
          const response = await fetch(url + (promotions ? '&discounted=1&page=' + page : ''));
          if (!response.ok) throw new Error('Could not load products');
          const data = await response.json();
          loadedProducts.push(...data.products);
          if (!promotions || !data.products.length || !(page < data.totalPages)) break;
        }
        setProducts(loadedProducts);

        let loadedCategories = [];
        const catRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/categories/store/${store._id}`);
        if (catRes.ok) {
          loadedCategories = await catRes.json();
          setCategories(loadedCategories);
        }

        storeCache[cacheKey] = {
          products: loadedProducts,
          categories: loadedCategories,
          primaryColor: store.branding?.primaryColor || '#111111',
          themeStyle: store.branding?.themeStyle || 'default',
          bannerUrls: bUrls,
          bannerUrl: bUrls[0] || null
        };
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [params.slug, previewColor, previewTheme, promotions, cacheKey, initialProducts, initialCategories, initialStore]);

  const showToast = useCallback(() => {
    const isKm = params.locale === 'km';
    setToast({ message: isKm ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to cart!', visible: true });
    setTimeout(() => setToast(t => ({ ...t, visible: false })), 1500);
  }, [params.locale]);

  // Keep promotion tabs independent of the selected tab and search results.
  const discountedProducts = promotions ? products.filter(p => Number(p.discountPercentage) > 0) : products;
  const categoryIds = new Set(promotions
    ? discountedProducts.map(p => String(p.category?._id ?? p.category ?? p.categoryId))
    : []);
  const parentIds = new Set(promotions
    ? categories.filter(c => categoryIds.has(String(c._id)) && c.parentCategory)
      .map(c => String(c.parentCategory._id ?? c.parentCategory))
    : []);
  const tabCategories = promotions
    ? categories.filter(c => categoryIds.has(String(c._id)) || (!c.parentCategory && parentIds.has(String(c._id))))
    : categories;
  const selectedSlug = promotions && !tabCategories.some(c => c.slug === activeCategorySlug)
    ? 'All' : activeCategorySlug;

  const keyword = search.trim().toLowerCase();
  const filteredProducts = discountedProducts.filter(p => {
    if (applied.brands.length && !productBrands(p).some(brand => applied.brands.includes(brand))) return false;
    const price = getDiscountedPrice(p.price, p.discountPercentage);
    if (applied.min && price < Number(applied.min)) return false;
    if (applied.max && price > Number(applied.max)) return false;
    if (keyword && ![p.title, p.titleKm, p.sku].some(v => v?.toLowerCase().includes(keyword))) return false;


    if (selectedSlug !== 'All') {
      const cat = categories.find(c => c.slug === selectedSlug);
      if (!cat) return false;

      const pCat = p.category?._id ?? p.category ?? p.categoryId;
      let matches = String(pCat) === String(cat._id);

      // If the active category is a Main Category, also allow products in its subcategories
      if (!matches && !cat.parentCategory) {
        const subCatIds = categories.filter(c => String(c.parentCategory?._id ?? c.parentCategory) === String(cat._id)).map(c => String(c._id));
        if (subCatIds.includes(String(pCat))) {
          matches = true;
        }
      }

      if (!matches) return false;
    }

    return true;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    switch (sortOption || 'newest') {
      case 'name-desc':
        return String(b.title || '').localeCompare(String(a.title || ''));
      case 'price-asc': {
        const pa = getDiscountedPrice(a.price, a.discountPercentage);
        const pb = getDiscountedPrice(b.price, b.discountPercentage);
        return pa - pb;
      }
      case 'price-desc': {
        const pa = getDiscountedPrice(a.price, a.discountPercentage);
        const pb = getDiscountedPrice(b.price, b.discountPercentage);
        return pb - pa;
      }
      case 'newest': {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      }
      case 'best-seller': {
        const ba = a.isBestSeller ? 1 : 0;
        const bb = b.isBestSeller ? 1 : 0;
        return bb - ba;
      }
      case 'name-asc':
      default:
        return String(a.title || '').localeCompare(String(b.title || ''));
    }
  });


  const pathname = usePathname();
  const base = '/' + params.locale + (isStorePath(pathname, params.slug) ? storePath(params.slug) : '');
  const link = (path: string) => appendThemeParams(base + '/' + path, searchParams);
  const home = viewMode === 'home' && !categorySlug;
  const categoryName = (cat: any) => isKm && cat.nameKm ? cat.nameKm : cat.name;
  const selected = categories.find(c => c.slug === activeCategorySlug);
  const roots = categories.filter(c => !c.parentCategory);
  const discounts = isKm ? 'ការបញ្ចុះតម្លៃ' : 'Discounts';
  const popular = isKm ? 'ផលិតផលលក់ដាច់' : 'Best sellers';
  const arrivals = isKm ? 'ផលិតផលនាំចូលថ្មីៗ' : 'New arrivals';
  const all = isKm ? 'ផលិតផលទាំងអស់' : 'All products';
  const catalogTitle = sortOption === 'newest' ? arrivals : sortOption === 'best-seller' ? popular : all;
  const heading = (label: string) => (
    <h2 className="skin-heading flex items-center gap-4">
      <span aria-hidden="true" className="flex-1 h-px bg-current opacity-15" />
      {label}
      <span aria-hidden="true" className="flex-1 h-px bg-current opacity-15" />
    </h2>
  );
  const productActionClass = "skin-cta rounded-lg px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2";
  const viewAll = (path: string) => (
    <div className="mt-6 flex justify-center">
      <Link className={productActionClass} href={link(path)}>{isKm ? 'មើលទាំងអស់' : 'View All'}<ArrowRight size={16} /></Link>
    </div>
  );
  const grid = (items: any[]) => (
    <div className={home ? "grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-5" : "grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5"}>
      {items.map(product => <ProductCard key={product._id} product={product} primaryColor={primaryColor}
        themeStyle={themeStyle} onAddToCart={showToast} isBestSeller={product.isBestSeller} />)}
    </div>
  );
  const collection = (label: string, path: string, items: any[]) => items.length > 0 && (
    <section>{heading(label)}{grid(items.slice(0, 8))}{items.length > 8 && viewAll(path)}</section>
  );
  const tiles = viewMode === 'categories' && (
    <section>
      {heading(isKm ? 'ប្រភេទផលិតផល' : 'Product categories')}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
        {roots.map(cat => {
          const ids = new Set([cat._id, ...categories.filter(c => c.parentCategory === cat._id).map(c => c._id)]);
          const photo = cat.imageUrl || products.find(p => ids.has(p.category?._id ?? p.category ?? p.categoryId) && p.imageUrl)?.imageUrl;
          return <Link key={cat._id} href={link('category/' + cat.slug)} className="group text-center text-sm font-semibold">
            <div className="aspect-square overflow-hidden grid place-items-center skin-tile rounded-xl border shadow-sm mb-2">
              {photo ? <img src={getOptimizedImageUrl(photo, 600)} loading="lazy" alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                : <span className="text-3xl">{categoryName(cat)?.slice(0, 1)}</span>}
            </div>
            {categoryName(cat)}
          </Link>
        })}
      </div>
    </section>
  );
  const tabs = [
    {slug: 'All', label: isKm ? 'ទាំងអស់' : 'All', Icon: LayoutGrid},
    ...tabCategories.map(cat => ({slug: cat.slug, label: categoryName(cat), Icon: Tag})),
  ];
  const empty = <p className="py-12 text-center">{isKm ? 'មិនទាន់មានផលិតផល' : 'No products yet'}</p>;
  return (
    <div className={home ? "skin-content pt-3 md:pt-4" : viewMode === 'categories' ? "skin-content pt-4 md:pt-6 space-y-10 md:space-y-14" : "skin-catalog max-w-7xl mx-auto px-4"}>
      <AddToCartToast {...toast} />
      {home ? <div className="space-y-10 md:space-y-14">
        {bannerUrls.length > 0 ? <StoreBannerCarousel images={bannerUrls.slice(0, 3)} wrapperClassName="w-full"
          containerClassName="relative rounded-2xl aspect-[2/1] md:aspect-[3/1] overflow-hidden w-full"
          activeDotColor={primaryColor} />
          : <Link href={link('products')} className="skin-hero rounded-2xl overflow-hidden">
            <div className="px-5 md:px-12 min-w-0">
              <h1 className="text-xl md:text-4xl font-bold break-words line-clamp-2">{initialStore?.name || arrivals}</h1>
              <span className="inline-flex gap-2 items-center mt-4 text-sm border-b pb-1">{all}<ArrowRight size={16} /></span>
            </div>
            <div className="relative h-full">
              {sortedProducts[0]?.imageUrl && <img className="h-full w-full object-cover" src={getOptimizedImageUrl(sortedProducts[0].imageUrl, 800)} alt="" />}
              {sortedProducts.length > 0 && <span className="skin-badge absolute right-3 bottom-3 text-sm font-semibold">{arrivals}</span>}
            </div>
          </Link>}
        <div className="space-y-6 md:space-y-8">
          {collection(discounts, 'promotions', products.filter(p => Number(p.discountPercentage) > 0))}
          {collection(popular, 'products?sort=best-seller', products.filter(p => p.isBestSeller))}
          {collection(arrivals, 'products?sort=newest', products)}
          {!products.length && empty}
        </div>
      </div> : viewMode === 'categories' ? <>
        {tiles}
        {!roots.length && <Link className="block text-center" href={link('products')}>{all}</Link>}
      </> : <section>
        <h1 className="text-2xl md:text-3xl font-bold text-center my-6 md:my-8">
          {viewMode === 'promotions' ? discounts : categorySlug && selected ? categoryName(selected) : catalogTitle}
        </h1>
        <div className="flex items-center gap-2.5 md:gap-3 mb-4">
          <label className="catalog-control skin-search-field flex flex-1 min-w-0 items-center gap-2 h-11 rounded-xl border px-3.5">
            <Search size={18} className="shrink-0" />
            <input type="search" enterKeyHint="search" value={search} onChange={e => setSearch(e.target.value)}
              className="min-w-0 w-full h-full bg-transparent text-[16px] rounded-xl"
              placeholder={isKm ? 'ស្វែងរកផលិតផល' : 'Search products'} aria-label={isKm ? 'ស្វែងរក' : 'Search products'} />
          </label>
          <CatalogFilterDrawer km={isKm} brands={brands} value={applied} apply={setApplied}
            clear={() => { setApplied(emptyFilters); setActiveCategorySlug('All'); setSearch(''); }} />
          <label className="catalog-control relative shrink-0 h-11 px-3.5 md:px-4 rounded-xl border inline-flex items-center gap-2 text-sm font-medium">
            <ArrowUpDown size={17} /><span className="hidden min-[375px]:inline">{isKm ? 'តម្រៀប' : 'Sort'}</span><ChevronDown size={15} />
            <select className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label={isKm ? 'តម្រៀប' : 'Sort'}
              value={sortOption} onChange={e => setSortOption(e.target.value)}>
              <option value="">{isKm ? 'លំនាំដើម' : 'Default'}</option>
              <option value="newest">{arrivals}</option>
              <option value="best-seller">{popular}</option>
              <option value="price-asc">{isKm ? 'តម្លៃទាបទៅខ្ពស់' : 'Price ↑'}</option>
              <option value="price-desc">{isKm ? 'តម្លៃខ្ពស់ទៅទាប' : 'Price ↓'}</option>
              <option value="name-asc">A–Z</option><option value="name-desc">Z–A</option>
            </select>
          </label>
        </div>
        <div ref={categoryTabsRef} className="flex items-center gap-2.5 overflow-x-auto py-1.5 mb-6">
          {tabs.map(({slug, label, Icon}) => {
            const active = selectedSlug === slug;
            return <button key={slug} type="button" aria-pressed={active} data-category-active={active}
              className="catalog-control rounded-md border border-transparent px-3.5 py-2 text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 outline-none focus:outline-none focus-visible:ring-0"
              onClick={() => setActiveCategorySlug(slug)}>
              <Icon className="w-4 h-4" />{label}
            </button>;
          })}
        </div>
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
            {Array.from({length: 8}).map((_, index) => (
              <div key={index} className="animate-pulse">
                <div className="aspect-square rounded-xl bg-stone-200/60 dark:bg-white/10" />
                <div className="mt-3 h-3 rounded-full bg-stone-200/60 dark:bg-white/10" />
                <div className="mt-2 h-3 w-2/3 rounded-full bg-stone-200/60 dark:bg-white/10" />
              </div>
            ))}
          </div>
        ) : sortedProducts.length ? grid(sortedProducts.slice(0,visibleProductCount)) : empty}
        {sortedProducts.length > visibleProductCount && (
          <div className="mt-6 flex justify-center">
            <button type="button" className={productActionClass} onClick={() => setVisibleProductCount(n => n + 24)}>
              {isKm ? 'មើលបន្ថែម' : 'Load more'}<ChevronDown size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>}
    </div>
  );
}
