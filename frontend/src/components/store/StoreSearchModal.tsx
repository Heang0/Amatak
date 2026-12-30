'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { useState, useEffect } from 'react';
import { X, Search, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useParams, useSearchParams } from 'next/navigation';
import { useResolvedThemeStyle, appendThemeParams, getBrandTextProps } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import SkincareSearch from './themes/SkincareSearch';
import ProductSalePrice from '@/components/store/ProductSalePrice';

interface Product {
  _id: string;
  title: string;
  titleKm?: string;
  slug: string;
  imageUrl: string;
  price: number;
  discountPercentage?: number;
}

export default function StoreSearchModal({ isOpen, onClose, slug, locale, primaryColor, themeStyle, storeId }: {
  isOpen: boolean; 
  onClose: () => void; 
  slug: string; 
  locale: string; 
  storeId?: string;
  primaryColor: string;
  themeStyle?: string;
}) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();
  const resolvedTheme = useResolvedThemeStyle(slug, themeStyle);
  const accent = resolvedTheme === 'fashion-editorial' ? searchParams.get('color') || primaryColor : undefined;
  const brand = getBrandTextProps(accent);
  const isSoftRounded = resolvedTheme === 'soft-rounded';
  const isSkincareClean = resolvedTheme === 'skincare-clean';

  const isPathRouting = isStorePath(pathname, String(params?.slug || ''));
  const basePath = isPathRouting && params?.slug ? `/${locale}${storePath(params.slug)}` : `/${locale}`;

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [viewport, setViewport] = useState<{ height: number; offsetTop: number } | null>(null);
  const customSearch = isSkincareClean && !!storeId;
  useEffect(() => {
    if (!isOpen) { setPage(1); setQuery(''); setProducts([]); setHasMore(false); setViewport(null); return; }
    if (customSearch) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const vv = window.visualViewport;
    const syncViewport = () => {
      setViewport({
        height: vv ? vv.height : window.innerHeight,
        offsetTop: vv ? vv.offsetTop : 0,
      });
    };
    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      document.body.style.overflow = previous;
    };
  }, [customSearch, isOpen]);

  useEffect(() => {
    if (customSearch || !isOpen) return;
    const controller = new AbortController();
    const { signal } = controller;
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(async () => {
      try {
        let id = storeId;
        if (!id) {
          const store = await fetch(api + '/api/stores/' + encodeURIComponent(slug), { signal });
          if (!store.ok) throw new Error();
          id = (await store.json())._id;
        }
        if (!id) throw new Error();
        const params = new URLSearchParams({ page: String(page), limit: '12', summary: '1', imageMode: 'url', search: query.trim() });
        const res = await fetch(api + '/api/products/store/' + encodeURIComponent(id) + '?' + params, { signal });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (signal.aborted) return;
        setProducts(previous => page === 1 ? data.products : [...previous, ...data.products]);
        setHasMore(page < data.totalPages);
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, query && page === 1 ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [customSearch, isOpen, storeId, slug, query, page, attempt]);

  if (!isOpen) return null;

  if (isSkincareClean && storeId) {
    return <SkincareSearch key={storeId} storeId={storeId} locale={locale} basePath={basePath} onClose={onClose} />;
  }

  const isKm = locale === 'km';

  return (
    <div 
      className={`fixed inset-0 z-[100] bg-black/60 backdrop-blur-2xs flex items-start justify-center px-3 sm:px-4 pb-3 sm:pb-4 animate-in fade-in duration-200 ${isSkincareClean ? 'skin-search-modal' : ''}`}
      style={viewport ? { paddingTop: `${Math.max(12, Math.round(viewport.offsetTop + 12))}px` } : { paddingTop: '12px' }}
      onClick={onClose}
    >
      <div 
        className={`w-full max-w-2xl bg-white dark:bg-[#111318] border border-gray-200 dark:border-white/[0.1] overflow-hidden flex flex-col animate-in slide-in-from-top-4 duration-300 ${
          isSkincareClean ? 'skin-search-panel rounded-2xl shadow-2xl' : isSoftRounded ? 'rounded-[20px]' : 'rounded-none shadow-2xl'
        }`}
        style={viewport ? { maxHeight: `${Math.max(220, Math.round(viewport.height - 24))}px` } : { maxHeight: 'calc(100dvh - 2rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar Header */}
        <div className="flex items-center px-4 sm:px-5 py-3 sm:py-4 border-b border-gray-100 dark:border-white/[0.06] shrink-0 gap-3">
          <Search style={brand.style} className={`text-gray-400 shrink-0 ${brand.className}`} size={18} />
          
          <input
            autoFocus
            style={{ caretColor: accent }}
            type="text"
            enterKeyHint="search"
            placeholder={isKm ? 'ស្វែងរកផលិតផល...' : 'Search for products, items, or collections...'}
            value={query}
            aria-label={isKm ? "ស្វែងរកផលិតផល" : "Search products"}
            onChange={(e) => { setQuery(e.target.value); setPage(1); setProducts([]); }}
            className={`w-full bg-transparent border-none outline-none text-[16px] sm:text-base font-medium text-gray-900 dark:text-white placeholder-gray-400 ${resolvedTheme === 'fashion-editorial' ? 'h-[48px]' : ''}`}
          />

          <button 
            onClick={onClose} 
            className="grid size-11 shrink-0 place-items-center text-gray-400 hover:text-black dark:hover:text-white transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Results Container */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {loading && page === 1 ? (
            <div className="flex justify-center py-16">
              <div style={{ borderTopColor: accent }} className={`w-7 h-7 border-2 border-gray-200 border-t-black dark:border-t-white animate-spin ${isSkincareClean ? 'rounded-full' : 'rounded-none'}`}></div>
            </div>
          ) : failed && page === 1 ? null : products.length === 0 ? (
            <div className="text-center py-16 text-xs font-bold uppercase tracking-wider text-gray-400">
              {isKm ? 'រកមិនឃើញលទ្ធផល' : 'No results found'} {query ? `for "${query}"` : ''}
            </div>
          ) : (
            <div>
              {!query && (
                <h3 className={`text-[11px] font-bold text-gray-400 ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} mb-3 px-1`}>
                  {isKm ? 'ផលិតផលណែនាំ' : 'SUGGESTED FOR YOU'}
                </h3>
              )}
              
              <div className="divide-y divide-gray-100 dark:divide-white/[0.04]">
                {products.map(product => {
                  const title = isKm && product.titleKm ? product.titleKm : product.title;

                  return (
                    <Link prefetch={false} key={product._id}
                      href={appendThemeParams(`${basePath}/product/${product.slug || product._id}`, searchParams)}
                      onClick={onClose}
                      className={`flex items-center gap-4 py-3 group hover:bg-gray-50 dark:hover:bg-white/[0.03] px-2 transition-colors ${isSkincareClean || isSoftRounded ? 'rounded-xl' : 'rounded-none'}`}
                    >
                      {/* Product Thumbnail */}
                      <div className={`w-14 h-14 shrink-0 bg-stone-100 dark:bg-stone-900 overflow-hidden border border-gray-200 dark:border-white/[0.08] ${isSkincareClean || isSoftRounded ? 'rounded-xl' : 'rounded-none'}`}>
                        {product.imageUrl ? (
                          <img 
                            src={getOptimizedImageUrl(product.imageUrl, 150)}
                            alt={title} 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-400">No Image</div>
                        )}
                      </div>

                      {/* Info */}
                      <div className={`flex-1 min-w-0 ${brand.className}`} style={brand.style}>
                        <h4 className={`text-xs sm:text-sm font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-wider'} text-gray-900 dark:text-white line-clamp-1 group-hover:text-black dark:group-hover:text-white`}>
                          {title}
                        </h4>
                        <ProductSalePrice
                          price={getDiscountedPrice(product.price, product.discountPercentage)}
                          originalPrice={product.price}
                          discountPercentage={product.discountPercentage}
                          priceClassName={`text-xs font-extrabold mt-1 ${accent ? 'text-current' : 'text-gray-900 dark:text-white'}`}
                          locale={locale}
                        />
                      </div>

                      <ArrowRight size={14} style={brand.style} className={`text-gray-300 dark:text-gray-600 group-hover:text-black dark:group-hover:text-white group-hover:translate-x-0.5 transition-all ${brand.className}`} />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
          {failed ? <button type="button" className="min-h-11 w-full underline" onClick={() => retry(n => n + 1)}>
            {isKm ? 'សាកល្បងម្ដងទៀត' : 'Retry search'}
          </button> : hasMore && products.length > 0 && (
            <button type="button" className="mt-3 min-h-11 w-full border text-sm" disabled={loading}
              onClick={() => setPage(n => n + 1)}>{isKm ? 'មើលបន្ថែម' : 'Show more'}</button>
          )}
        </div>
      </div>
    </div>
  );
}
