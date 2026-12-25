'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { loadFavoriteProducts } from '@/lib/storeCatalog';
import { useCheckoutStore } from '@/components/store/CheckoutStoreProvider';
import { useState, useEffect } from 'react';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { Heart, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import ProductCard from '@/components/store/ProductCard';
import { appendThemeParams, getBrandTextProps, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreFavoritesPageSoftRounded({ params }: { params: { locale: string; slug: string } }) {
  const pathname = usePathname();
  const sharedStore = useCheckoutStore();
  const searchParams = useSearchParams();
  const { favorites } = useFavoritesStore();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<any[]>([]);
  const [primaryColor, setPrimaryColor] = useState(searchParams?.get('color') || '#111111');
  const brandText = getBrandTextProps(primaryColor);
  const contrastText = getContrastTextColor(primaryColor);
  const [toastVisible, setToastVisible] = useState(false);
  const isKm = params.locale === 'km';

  const isPathRouting = isStorePath(pathname, params.slug);
  const basePath = isPathRouting ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;
  const storeHomeHref = appendThemeParams(basePath, searchParams);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const loadStoreAndProducts = async () => {
      try {
        const store = sharedStore ?? await (async () => {
          const response = await fetch(
            (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') +
            '/api/stores/' + encodeURIComponent(params.slug),
            { signal: controller.signal }
          );
          if (!response.ok) throw new Error('Store unavailable');
          return response.json();
        })();
        if (controller.signal.aborted) return;
        if (!searchParams?.get('color') && store.branding?.primaryColor) {
          setPrimaryColor(store.branding.primaryColor);
        }

        const ids = new Set(favorites.map(f => f.productId));
        const matches = await loadFavoriteProducts(store._id, ids, signal);
        if (!signal.aborted) setProducts(matches);
      } catch (err) {
        if (!signal.aborted) console.error(err);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    if (favorites.length > 0) loadStoreAndProducts();
    else setLoading(false);
    return () => controller.abort();
  }, [params.slug, favorites, searchParams, sharedStore]);

  const displayProducts = products.filter((p) => favorites.some((f) => f.productId === p._id));

  return (
    <div className="bg-white dark:bg-[#0D0F14] min-h-[75vh] pb-24">
      <div
        className={`fixed top-5 left-1/2 -translate-x-1/2 w-max max-w-sm z-[200] flex items-center gap-2 bg-white dark:bg-[#14171F] border border-gray-200 dark:border-white/15 px-4 py-2.5 rounded-full text-xs font-semibold text-gray-900 dark:text-white transition-all duration-200 ${
          toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <CheckCircle size={15} style={{ color: primaryColor }} />
        <span>{isKm ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to bag!'}</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
        <div className="flex items-center justify-between">
          <h1 className={`text-2xl font-semibold tracking-tight ${brandText.className}`} style={brandText.style}>
            {isKm ? 'ចំណូលចិត្ត' : 'Wishlist'}
          </h1>
          <span className="px-3 py-1 rounded-full border border-gray-200 dark:border-white/15 text-xs font-semibold text-gray-600 dark:text-gray-300">
            {displayProducts.length} {isKm ? 'មុខ' : 'items'}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-square rounded-[18px] bg-gray-100 dark:bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : displayProducts.length === 0 ? (
          <div className="py-16 px-6 rounded-[18px] border border-gray-200/80 dark:border-white/10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full border border-gray-200 dark:border-white/15 mx-auto flex items-center justify-center bg-gray-50 dark:bg-white/[0.04]">
              <Heart size={24} style={{ color: primaryColor }} />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isKm ? 'អ្នកមិនទាន់មានផលិតផលចំណូលចិត្តទេ។' : 'Your wishlist is empty.'}
            </p>
            <Link
              href={storeHomeHref}
              className="inline-block px-6 py-3 rounded-full text-sm font-bold"
              style={{ backgroundColor: primaryColor, color: contrastText }}
            >
              {isKm ? 'រុករកទំនិញ' : 'Explore Products'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {displayProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                primaryColor={primaryColor}
                themeStyle="soft-rounded"
                onAddToCart={() => {
                  setToastVisible(true);
                  setTimeout(() => setToastVisible(false), 1500);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
