'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight, Bookmark } from 'lucide-react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function CartDrawerDefault({}: {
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
  const checkoutHref = isPathRouting ? `/${params.locale}${storePath(params.slug)}/checkout` : `/${params.locale}/checkout`;

  useEffect(() => {
    if (items.length > 0) {
      router.prefetch(checkoutHref);
    }
  }, [router, checkoutHref, items.length]);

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
  return (
    <>
      <div className="cart-backdrop fixed inset-0 bg-gray-900/40 z-[100] transition-opacity backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
      <div className="cart-panel fixed inset-y-0 right-0 w-full sm:w-[420px] bg-white dark:bg-[#111318] z-[101] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out border-l border-gray-200 dark:border-white/10 rounded-l-3xl overflow-hidden">
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-100 dark:border-white/5 shrink-0 bg-gray-50/50 dark:bg-white/5">
          <span className="text-sm font-bold text-gray-900 dark:text-white">
            {isKm ? 'កន្ត្រករបស់អ្នក' : 'Your Bag'}
          </span>
          <button onClick={() => setDrawerOpen(false)} className="p-2 -mr-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white bg-white dark:bg-white/5 rounded-full shadow-sm hover:shadow-md transition-all">
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        <div className="flex items-center gap-6 px-6 border-b border-gray-100 dark:border-white/5 text-sm font-semibold">
          <button onClick={() => setActiveTab('bag')} className={`flex items-center gap-2 py-4 border-b-2 transition-colors ${activeTab === 'bag' ? 'border-gray-900 text-gray-900 dark:border-white dark:text-white' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <span>{isKm ? 'កន្ត្រក' : 'Shopping Bag'}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeTab === 'bag' ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 text-gray-500 dark:bg-white/10'}`}>{items.length}</span>
          </button>
          <button onClick={() => setActiveTab('fav')} className={`flex items-center gap-2 py-4 border-b-2 transition-colors ${activeTab === 'fav' ? 'border-gray-900 text-gray-900 dark:border-white dark:text-white' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'}`}>
            <span>{isKm ? 'ចំណូលចិត្ត' : 'Favorites'}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeTab === 'fav' ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 text-gray-500 dark:bg-white/10'}`}>{favorites.length}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 bg-gray-50/30 dark:bg-black/20">
          {activeTab === 'bag' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-16 h-16 bg-white dark:bg-white/5 rounded-2xl flex items-center justify-center mb-4 shadow-sm border border-gray-100 dark:border-white/5">
                  <ShoppingBag size={24} className="text-gray-400" />
                </div>
                <p className="text-sm font-bold text-gray-900 dark:text-white mb-4">
                  {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty'}
                </p>
                <button onClick={() => setDrawerOpen(false)} className="px-6 py-2.5 bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-bold rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
                  {isKm ? 'បន្តការទិញ' : 'Continue Shopping'}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.cartItemId} className="flex gap-4 p-3 bg-white dark:bg-white/5 rounded-2xl shadow-sm border border-gray-100 dark:border-white/5">
                  <div className="w-20 h-20 shrink-0 bg-gray-50 dark:bg-black/20 rounded-xl overflow-hidden">
                    {item.imageUrl ? <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-gray-300"><ShoppingBag size={20} /></div>}
                  </div>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">{isKm && item.titleKm ? item.titleKm : item.title}</h3>
                      <button onClick={() => removeItem(item.cartItemId)} className="p-1.5 text-gray-400 hover:text-red-500 bg-gray-50 hover:bg-red-50 dark:bg-white/5 dark:hover:bg-red-500/20 rounded-full transition-colors"><Trash2 size={14} /></button>
                    </div>
                    <p className="text-sm font-black text-gray-900 dark:text-white mt-1">${item.price.toFixed(2)}</p>
                    {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                      <p className="text-[11px] text-gray-500 mt-1">{Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}</p>
                    )}
                    <div className="mt-auto pt-2 flex items-center gap-2">
                      <div className="flex items-center bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 h-8 rounded-lg px-1">
                        <button onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-white rounded-md"><Minus size={12} strokeWidth={2.5} /></button>
                        <span className="w-8 text-center font-bold text-xs">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-white rounded-md"><Plus size={12} strokeWidth={2.5} /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 bg-white dark:bg-white/5 rounded-2xl flex items-center justify-center mb-4 shadow-sm border border-gray-100 dark:border-white/5">
                <Bookmark size={24} className="text-gray-400" />
              </div>
              <p className="text-sm font-bold text-gray-900 dark:text-white mb-4">
                {isKm ? `អ្នកមាន ${favorites.length} ចំណូលចិត្ត` : `You have ${favorites.length} saved items`}
              </p>
              <button onClick={() => { setDrawerOpen(false); router.push(isPathRouting ? `/${params.locale}${storePath(params.slug)}/favorites` : `/${params.locale}/favorites`); }} className="px-6 py-2.5 bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-bold rounded-xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all">
                {isKm ? 'មើលចំណូលចិត្ត' : 'View Favorites'}
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-white dark:bg-[#111318] border-t border-gray-100 dark:border-white/5 space-y-4 shadow-[0_-10px_30px_rgba(0,0,0,0.03)]">
            <div className="space-y-2 text-sm font-medium">
              <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>{isKm ? 'សរុបបណ្ដោះអាសន្ន' : 'Subtotal'}</span><span className="font-bold text-gray-900 dark:text-white">${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-gray-600 dark:text-gray-400"><span>{isKm ? 'តម្លៃដឹកជញ្ជូន' : 'Delivery fee'}</span><span className="font-bold text-emerald-500">Free</span></div>
              <div className="flex justify-between pt-3 border-t border-gray-100 dark:border-white/5 text-base font-black text-gray-900 dark:text-white"><span>{isKm ? 'សរុបរួម' : 'Total'}</span><span>${subtotal.toFixed(2)}</span></div>
            </div>
            <button onClick={(e) => { e.preventDefault(); setIsCheckoutLoading(true); router.push(checkoutHref); }} disabled={isCheckoutLoading} className="w-full py-3.5 bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all">
              <span>{isKm ? 'បន្តការទូទាត់' : 'Proceed to Checkout'}</span>
              <ArrowRight size={16} strokeWidth={2.5} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
