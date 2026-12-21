'use client';

import { useEffect, useState, useRef } from 'react';
import { ChevronLeft, Heart, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import ProductCard from '@/components/store/ProductCard';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { isStorePath, storePath } from '@/lib/storePath';

type Product = { _id: string };
type Catalog = { products: Product[]; color: string };

async function loadCatalog(slug: string, signal: AbortSignal): Promise<Catalog> {
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const response = await fetch(api + '/api/stores/' + encodeURIComponent(slug), { signal });
  if (!response.ok) throw new Error('Store unavailable');
  const store = await response.json();
  const products: Product[] = [];
  for (let page = 1; ; page++) {
    const result = await fetch(api + '/api/products/store/' + store._id + '?limit=1000&summary=1&page=' + page, { signal });
    if (!result.ok) throw new Error('Products unavailable');
    const data = await result.json();
    products.push(...data.products);
    if (!data.products.length || !(page < data.totalPages)) break;
  }
  return { products, color: store.branding?.primaryColor || '#111111' };
}

export default function FavoritesPage({ params }: { params: { locale: string; slug: string } }) {
  const { locale, slug } = params;
  const query = useSearchParams();
  const path = isStorePath(usePathname(), slug) ? storePath(slug) : '';
  const home = appendThemeParams('/' + locale + path, query);
  const km = locale === 'km';
  const local = useFavoritesStore(state => state.favorites);
  const account = useCustomerAuthStore(state => state.customerInfo?.favorites);
  const ids = new Set(local.map(item => item.productId));
  for (const item of account || []) {
    const id = typeof item === 'string' ? item : item?._id;
    if (id) ids.add(id);
  }

  const [attempt, retry] = useState(0);
  const key = slug + ':' + attempt;
  const [result, setResult] = useState<{ key: string; catalog: Catalog | null }>();
  const hasFavorites = ids.size > 0;
  useEffect(() => {
    if (!hasFavorites) return;
    const controller = new AbortController();
    loadCatalog(slug, controller.signal)
      .then(catalog => { if (!controller.signal.aborted) setResult({ key, catalog }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, catalog: null }); });
    return () => controller.abort();
  }, [slug, key, hasFavorites]);

  const [added, setAdded] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  function showToast() {
    clearTimeout(timeout.current);
    setAdded(true);
    timeout.current = setTimeout(() => setAdded(false), 1500);
  }

  const catalog = result?.key === key ? result.catalog : undefined;
  const products = catalog?.products.filter(product => ids.has(product._id)) || [];
  const failed = hasFavorites && catalog === null;
  return (
    <div className="skin-content min-h-[65vh] pb-24 pt-5 sm:pt-8">
      <div className="relative">
        <Link href={home} aria-label={km ? 'ត្រឡប់ទៅហាង' : 'Back to store'}
          className="absolute left-0 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-[var(--line)] hover:bg-[var(--wash)]">
          <ChevronLeft size={20} />
        </Link>
        <h1 className="skin-heading gap-4 px-14">
          <span aria-hidden className="h-px flex-1 bg-[var(--line)]" />
          {km ? 'ផលិតផលពេញចិត្ត' : 'Favorites'}
          <span aria-hidden className="h-px flex-1 bg-[var(--line)]" />
        </h1>
      </div>
      {hasFavorites && catalog === undefined ? (
        <div role="status" aria-label={km ? 'កំពុងផ្ទុក' : 'Loading favorites'} className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {[1, 2, 3, 4].map(n => <div key={n} className="aspect-[3/4] rounded-2xl bg-[var(--wash)] motion-safe:animate-pulse" />)}
        </div>
      ) : products.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {products.map(product => (
            <ProductCard key={product._id} product={product} primaryColor={query.get('color') || catalog?.color}
              themeStyle="skincare-clean" onAddToCart={showToast} />
          ))}
        </div>
      ) : (
        <section className="flex flex-col items-center rounded-2xl border border-[var(--line)] px-5 py-16 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-[var(--wash)] text-[var(--skin-accent)]">
            <Heart size={28} strokeWidth={1.5} />
          </span>
          {failed ? (
            <>
              <p role="alert" className="mt-5 font-semibold">{km ? 'មិនអាចផ្ទុកផលិតផលពេញចិត្តបានទេ' : 'Could not load favorites'}</p>
              <button onClick={() => retry(n => n + 1)} className="skin-cta mt-6 rounded-xl px-6 py-3 text-sm font-semibold">
                {km ? 'សាកល្បងម្តងទៀត' : 'Try again'}
              </button>
            </>
          ) : (
            <>
              <h2 className="mt-5 text-lg font-semibold">{km ? 'មិនទាន់មានផលិតផលពេញចិត្តទេ' : 'No favorites yet'}</h2>
              <p className="mt-2 text-sm leading-6 opacity-70">{km ? 'ចុចលើរូបបេះដូងដើម្បីរក្សាទុកផលិតផលនៅទីនេះ។' : 'Tap the heart on a product to save it here.'}</p>
              <Link href={home} className="skin-cta mt-6 rounded-xl px-6 py-3 text-sm font-semibold">
                {km ? 'បន្តទិញទំនិញ' : 'Continue shopping'}
              </Link>
            </>
          )}
        </section>
      )}
      {added && (
        <div role="status" className="skin-cta fixed left-1/2 top-6 z-[200] flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold shadow-lg">
          <CheckCircle size={18} />{km ? 'បានបញ្ចូលទៅកន្ត្រក!' : 'Added to bag!'}
        </div>
      )}
    </div>
  );
}
