'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight, Bookmark } from 'lucide-react';
import { appendThemeParams, getContrastTextColor, getBrandTextProps } from '@/lib/hooks/useResolvedThemeStyle';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function CartDrawerFashionEditorial({ primaryColor = '#111111' }: {
  primaryColor?: string;
  themeStyle?: string;
}) {
  const { items, isDrawerOpen, setDrawerOpen, removeItem, updateQuantity, getTotalPrice } = useCartStore();
  const favorites = useFavoritesStore(state => state.favorites);
  const params = useParams<{locale:string;slug:string}>();
  const pathname = usePathname();
  const router = useRouter();
  const isKm = params.locale === 'km';
  const [activeTab, setActiveTab] = useState<'bag' | 'fav'>('bag');
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  const isPathRouting = isStorePath(pathname, params.slug);
  const searchParams = useSearchParams();
  const accent = searchParams?.get('color') || primaryColor;
  const filled = { backgroundColor: accent, color: getContrastTextColor(accent) };
  const brand = getBrandTextProps(accent);
  const activeStyle = { borderColor: accent, ...brand.style };
  const checkoutHref = appendThemeParams(isPathRouting ? `/${params.locale}${storePath(params.slug)}/checkout` : `/${params.locale}/checkout`, searchParams);

  useEffect(() => {
    if (items.length > 0) {
      router.prefetch(checkoutHref);
    }
  }, [router, checkoutHref, items.length]);
  const favoritesHref = appendThemeParams(isPathRouting ? `/${params.locale}${storePath(params.slug)}/favorites` : `/${params.locale}/favorites`, searchParams);

  useEffect(() => {
    if (!isCheckoutLoading) return;

    const timer = window.setTimeout(() => {
      setIsCheckoutLoading(false);
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [isCheckoutLoading]);

  if (!isDrawerOpen) return null;
  const subtotal = getTotalPrice();

  // -------------------------------------------------------------
  // THEME 4: DEFAULT MODERN RETAIL (Glassmorphism & Soft Radii)
  // -------------------------------------------------------------


  // -------------------------------------------------------------
  // THEME 5: SKINCARE & BEAUTY (Clean Apothecary)
  // -------------------------------------------------------------


  // -------------------------------------------------------------
  // THEME 3: NEO-BRUTALISM
  // -------------------------------------------------------------


  // -------------------------------------------------------------
  // THEME 1: FASHION EDITORIAL / AURUM (Fallback)
  // -------------------------------------------------------------
  return (
    <>
      <div className="cart-backdrop fixed inset-0 bg-black/50 z-[100] transition-opacity backdrop-blur-2xs" onClick={() => setDrawerOpen(false)} />
      <div className="cart-panel fixed inset-y-0 right-0 w-full sm:w-[420px] bg-white dark:bg-[#111318] z-[101] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out border-l border-gray-100 dark:border-white/[0.08]">
        <div className="h-14 md:h-16 flex items-center justify-between px-4 md:px-6 border-b border-gray-100 dark:border-white/[0.06] shrink-0">
          <span style={brand.style} className={`text-xs font-bold uppercase ${isKm ? 'tracking-normal' : 'tracking-widest'} ${brand.className}`}>
            {isKm ? 'កន្ត្រករបស់អ្នក' : 'YOUR SELECTION'}
          </span>
          <button onClick={() => setDrawerOpen(false)} aria-label={isKm ? "បិទ" : "Close cart"} className="grid size-11 place-items-center -mr-1 text-gray-800 dark:text-white hover:opacity-60 transition-opacity">
            <X size={21} strokeWidth={1.5} />
          </button>
        </div>

        <div className={`flex items-center gap-6 px-4 md:px-6 pt-3 pb-3 border-b border-gray-100 dark:border-white/[0.06] text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'}`}>
          <button style={activeTab === 'bag' ? activeStyle : undefined} onClick={() => setActiveTab('bag')} className={`flex items-center gap-2 transition-colors pb-1 border-b-2 ${activeTab === 'bag' ? 'font-extrabold ' + brand.className : 'border-transparent text-gray-400 hover:text-black dark:hover:text-white'}`}>
            <span>{isKm ? 'កន្ត្រក' : 'SHOPPING BAG'}</span>
            <span style={activeTab === 'bag' ? filled : undefined} className={`text-[10px] px-1.5 py-0.5 min-w-[20px] text-center leading-none ${activeTab === 'bag' ? '' : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400'}`}>{items.length}</span>
          </button>
          <button style={activeTab === 'fav' ? activeStyle : undefined} onClick={() => setActiveTab('fav')} className={`flex items-center gap-2 transition-colors pb-1 border-b-2 ${activeTab === 'fav' ? 'font-extrabold ' + brand.className : 'border-transparent text-gray-400 hover:text-black dark:hover:text-white'}`}>
            <span>{isKm ? 'ចំណូលចិត្ត' : 'FAVORITE'}</span>
            <span style={activeTab === 'fav' ? filled : undefined} className={`text-[10px] px-1.5 py-0.5 min-w-[20px] text-center leading-none ${activeTab === 'fav' ? '' : 'bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400'}`}>{favorites.length}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 divide-y divide-gray-100 dark:divide-white/[0.04]">
          {activeTab === 'bag' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-16">
                <div className="w-14 h-14 bg-gray-100 dark:bg-white/[0.05] rounded-none flex items-center justify-center mb-3 border border-gray-200 dark:border-white/10">
                  <ShoppingBag size={22} className="text-gray-400" />
                </div>
                <p className={`text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-wider'} text-gray-900 dark:text-white`}>
                  {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty'}
                </p>
                <button onClick={() => setDrawerOpen(false)} style={filled} className={`mt-4 px-6 py-2.5 hover:opacity-90 text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} rounded-none transition-all`}>
                  {isKm ? 'បន្តការទិញ' : 'Continue Shopping'}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.cartItemId} className="pt-5 first:pt-0 flex gap-4">
                  <div className="w-20 h-20 shrink-0 bg-stone-100 dark:bg-stone-900 rounded-none overflow-hidden border border-gray-200 dark:border-white/[0.08]">
                    {item.imageUrl ? <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No Image</div>}
                  </div>
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <h3 className="font-bold text-xs uppercase tracking-wider text-gray-900 dark:text-white line-clamp-1">{isKm && item.titleKm ? item.titleKm : item.title}</h3>
                      <p style={brand.style} className={`text-xs font-extrabold mt-0.5 ${brand.className}`}>${item.price.toFixed(2)}</p>
                      {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                        <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">{Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-2">
                      <div className="flex items-center border border-gray-300 dark:border-white/20 h-8 px-1">
                        <button aria-label={isKm ? "បន្ថយចំនួន" : "Decrease quantity"} onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))} className="cart-step grid w-8 h-7 place-items-center text-gray-500 hover:text-black dark:hover:text-white"><Minus size={11} /></button>
                        <span style={brand.style} className={`w-7 text-center font-bold text-xs ${brand.className}`}>{item.quantity}</span>
                        <button aria-label={isKm ? "បង្កើនចំនួន" : "Increase quantity"} onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)} className="cart-step grid w-8 h-7 place-items-center text-gray-500 hover:text-black dark:hover:text-white"><Plus size={11} /></button>
                      </div>
                      <button onClick={() => removeItem(item.cartItemId)} aria-label={isKm ? "លុបទំនិញ" : "Remove item"} className="grid size-11 shrink-0 place-items-center text-gray-400 hover:text-rose-500 transition-colors"><Trash2 size={14} /></button>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center py-16">
              <div className="w-14 h-14 bg-gray-100 dark:bg-white/[0.05] rounded-none flex items-center justify-center mb-3 border border-gray-200 dark:border-white/10">
                <Bookmark size={22} className="text-gray-400" />
              </div>
              <p className={`text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-wider'} text-gray-900 dark:text-white mb-2`}>
                {isKm ? `អ្នកមាន ${favorites.length} ចំណូលចិត្ត` : `You have ${favorites.length} saved items`}
              </p>
              <button onClick={() => { setDrawerOpen(false); router.push(favoritesHref); }} style={filled} className={`mt-4 px-6 py-2.5 hover:opacity-90 text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} rounded-none transition-all`}>
                {isKm ? 'មើលចំណូលចិត្ត' : 'View Favorites'}
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-gray-100 dark:border-white/[0.06] bg-white dark:bg-[#111318] space-y-4">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center text-gray-600 dark:text-gray-400"><span className="uppercase tracking-wider">{isKm ? 'សរុបបណ្ដោះអាសន្ន' : 'Subtotal'}</span><span style={brand.style} className={`font-bold ${brand.className}`}>${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between items-center pt-2 border-t border-gray-100 dark:border-white/[0.06] text-sm font-black text-gray-900 dark:text-white"><span className="uppercase tracking-wider">{isKm ? 'សរុបរួម' : 'TOTAL'}</span><span style={brand.style} className={brand.className}>${subtotal.toFixed(2)}</span></div>
            </div>
            <button onClick={(e) => { e.preventDefault(); setIsCheckoutLoading(true); router.push(checkoutHref); }} disabled={isCheckoutLoading} style={filled} className={`w-full h-12 hover:opacity-90 text-xs font-bold ${isKm ? 'tracking-normal' : 'uppercase tracking-widest'} transition-all flex items-center justify-center gap-2 active:scale-98 shadow-sm rounded-none`}>
              <span>{isKm ? 'បន្តការទូទាត់' : 'CONTINUE TO CHECKOUT'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
