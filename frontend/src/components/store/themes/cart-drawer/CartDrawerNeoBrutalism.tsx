'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { X, Minus, Plus, Trash2, ShoppingBag, ArrowRight, Bookmark } from 'lucide-react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function CartDrawerNeoBrutalism({}: {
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


  // -------------------------------------------------------------
  // THEME 5: SKINCARE & BEAUTY (Clean Apothecary)
  // -------------------------------------------------------------


  // -------------------------------------------------------------
  // THEME 3: NEO-BRUTALISM
  // -------------------------------------------------------------
  return (
    <>
      <div className="cart-backdrop fixed inset-0 bg-black/60 z-[100]" onClick={() => setDrawerOpen(false)} />
      <div className="cart-panel fixed inset-y-0 right-0 w-full sm:w-[420px] bg-white dark:bg-[#111] z-[101] shadow-[-10px_0px_0px_0px_rgba(0,0,0,1)] dark:shadow-[-10px_0px_0px_0px_rgba(255,255,255,1)] flex flex-col transform transition-transform duration-200 border-l-[4px] border-black dark:border-white">
        <div className="h-16 flex items-center justify-between px-6 border-b-[4px] border-black dark:border-white shrink-0 bg-[#c084fc] dark:bg-[#9333ea]">
          <span className="text-sm font-black uppercase tracking-widest text-black dark:text-white">
            {isKm ? 'កន្ត្រករបស់អ្នក' : 'YOUR SELECTION'}
          </span>
          <button onClick={() => setDrawerOpen(false)} className="p-1 border-[3px] border-black dark:border-white bg-white dark:bg-black text-black dark:text-white hover:scale-110 active:scale-95 transition-transform shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)]">
            <X size={18} strokeWidth={3} />
          </button>
        </div>

        <div className="flex items-center px-6 border-b-[4px] border-black dark:border-white text-sm font-black uppercase tracking-tight bg-gray-100 dark:bg-black">
          <button onClick={() => setActiveTab('bag')} className={`flex-1 flex items-center justify-center gap-2 py-4 border-r-[4px] border-black dark:border-white transition-colors ${activeTab === 'bag' ? 'bg-[#ffeb3b] text-black' : 'text-gray-500 hover:text-black dark:text-gray-400 dark:hover:text-white'}`}>
            <span>{isKm ? 'កន្ត្រក' : 'BAG'}</span>
            <span className="bg-black text-white px-2 py-0.5 border-[2px] border-black">{items.length}</span>
          </button>
          <button onClick={() => setActiveTab('fav')} className={`flex-1 flex items-center justify-center gap-2 py-4 transition-colors ${activeTab === 'fav' ? 'bg-[#4ade80] text-black' : 'text-gray-500 hover:text-black dark:text-gray-400 dark:hover:text-white'}`}>
            <span>{isKm ? 'ចំណូលចិត្ត' : 'FAV'}</span>
            <span className="bg-black text-white px-2 py-0.5 border-[2px] border-black">{favorites.length}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
          {activeTab === 'bag' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-16 h-16 bg-[#ffeb3b] border-[3px] border-black flex items-center justify-center mb-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <ShoppingBag size={28} strokeWidth={3} className="text-black" />
                </div>
                <p className="text-base font-black text-black dark:text-white uppercase mb-4">
                  {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'CART IS EMPTY'}
                </p>
                <button onClick={() => setDrawerOpen(false)} className="px-6 py-3 bg-black text-white dark:bg-white dark:text-black text-sm font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all">
                  {isKm ? 'ទិញទំនិញ' : 'SHOP NOW'}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.cartItemId} className="flex gap-4 p-3 border-[3px] border-black dark:border-white bg-white dark:bg-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)]">
                  <div className="w-20 h-20 shrink-0 bg-gray-100 dark:bg-gray-800 border-[2px] border-black dark:border-white p-1">
                    {item.imageUrl ? <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover border-[2px] border-black dark:border-white" /> : <div className="w-full h-full flex items-center justify-center border-[2px] border-black"><ShoppingBag size={20} /></div>}
                  </div>
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-black text-sm uppercase text-black dark:text-white line-clamp-1">{isKm && item.titleKm ? item.titleKm : item.title}</h3>
                        <button onClick={() => removeItem(item.cartItemId)} className="p-1 border-[2px] border-black dark:border-white bg-rose-400 text-black hover:bg-rose-500 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"><Trash2 size={12} strokeWidth={3} /></button>
                      </div>
                      <p className="text-sm font-black text-black dark:text-white bg-[#ffeb3b] w-fit px-1 border-[2px] border-black mt-1">${item.price.toFixed(2)}</p>
                    </div>
                    <div className="flex items-center gap-1 border-[2px] border-black dark:border-white w-fit bg-gray-100 dark:bg-gray-800">
                      <button onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))} className="w-7 h-7 flex items-center justify-center text-black dark:text-white border-r-[2px] border-black dark:border-white hover:bg-white dark:hover:bg-gray-700"><Minus size={14} strokeWidth={3} /></button>
                      <span className="w-8 text-center font-black text-sm text-black dark:text-white">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)} className="w-7 h-7 flex items-center justify-center text-black dark:text-white border-l-[2px] border-black dark:border-white hover:bg-white dark:hover:bg-gray-700"><Plus size={14} strokeWidth={3} /></button>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 bg-[#4ade80] border-[3px] border-black flex items-center justify-center mb-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <Bookmark size={28} strokeWidth={3} className="text-black" />
              </div>
              <p className="text-base font-black text-black dark:text-white uppercase mb-4">
                {isKm ? `អ្នកមាន ${favorites.length} ចំណូលចិត្ត` : `${favorites.length} SAVED`}
              </p>
              <button onClick={() => { setDrawerOpen(false); router.push(isPathRouting ? `/${params.locale}${storePath(params.slug)}/favorites` : `/${params.locale}/favorites`); }} className="px-6 py-3 bg-black text-white dark:bg-white dark:text-black text-sm font-black uppercase shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:translate-x-[4px] active:translate-y-[4px] active:shadow-none transition-all">
                {isKm ? 'មើលចំណូលចិត្ត' : 'VIEW SAVED'}
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t-[4px] border-black dark:border-white bg-white dark:bg-[#111] space-y-4">
            <div className="space-y-2 text-sm font-black uppercase tracking-tight">
              <div className="flex justify-between text-black dark:text-white"><span>{isKm ? 'សរុបបណ្ដោះអាសន្ន' : 'SUBTOTAL'}</span><span className="bg-[#ffeb3b] px-1 border-[2px] border-black text-black">${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between pt-3 border-t-[3px] border-black dark:border-white text-black dark:text-white text-lg"><span>{isKm ? 'សរុបរួម' : 'TOTAL'}</span><span className="bg-[#4ade80] px-1 border-[2px] border-black text-black">${subtotal.toFixed(2)}</span></div>
            </div>
            <button onClick={(e) => { e.preventDefault(); setIsCheckoutLoading(true); router.push(checkoutHref); }} disabled={isCheckoutLoading} className="w-full py-4 bg-black text-white dark:bg-white dark:text-black text-base font-black uppercase flex items-center justify-center gap-3 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-[6px_6px_0px_0px_rgba(255,255,255,1)] active:translate-x-[6px] active:translate-y-[6px] active:shadow-none transition-all">
              <span>{isKm ? 'ទូទាត់ប្រាក់' : 'CHECKOUT'}</span>
              <ArrowRight size={20} strokeWidth={3} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
