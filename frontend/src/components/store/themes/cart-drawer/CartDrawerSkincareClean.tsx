'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { X, Minus, Plus, ShoppingBag, Bookmark } from 'lucide-react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function CartDrawerSkincareClean({ primaryColor = '#333333' }: {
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
    if (isCheckoutLoading) {
      setIsCheckoutLoading(false);
      setDrawerOpen(false);
    }
  }, [pathname, isCheckoutLoading, setDrawerOpen]);

  if (!isDrawerOpen) return null;
  const subtotal = getTotalPrice();

  // -------------------------------------------------------------
  // THEME 4: DEFAULT MODERN RETAIL (Glassmorphism & Soft Radii)
  // -------------------------------------------------------------


  // -------------------------------------------------------------
  // THEME 5: SKINCARE & BEAUTY (Clean Apothecary)
  // -------------------------------------------------------------
  return (
    <>
      <div className="cart-backdrop fixed inset-0 bg-[#333]/20 z-[100] transition-opacity backdrop-blur-md" onClick={() => setDrawerOpen(false)} />
      <div className="cart-panel skin-cart-panel fixed inset-y-0 right-0 w-full sm:w-[420px] bg-[#FAF9F6] dark:bg-[#0C0C0C] z-[101] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out">
        <div className="h-16 flex items-center justify-between px-6 border-b border-[#E5E5E5] dark:border-[#222] shrink-0">
          <span className="text-xs font-medium uppercase tracking-widest text-[#333] dark:text-[#E5E5E5]">
            {isKm ? 'កន្ត្រករបស់អ្នក' : 'APOTHECARY BAG'}
          </span>
          <button onClick={() => setDrawerOpen(false)} className="p-2 -mr-2 text-[#333] dark:text-[#E5E5E5] hover:opacity-70 transition-opacity">
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex items-center gap-6 px-6 border-b border-[#E5E5E5] dark:border-[#222] text-xs uppercase tracking-widest">
          <button onClick={() => setActiveTab('bag')} className={`flex items-center gap-2 py-4 transition-colors ${activeTab === 'bag' ? 'border-b' : 'text-[#888] border-b border-transparent'}`} style={activeTab === 'bag' ? { color: primaryColor, borderBottomColor: primaryColor } : undefined}>
            <span>{isKm ? 'កន្ត្រក' : 'BAG'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-sm" style={{ backgroundColor: primaryColor, color: 'white' }}>{items.length}</span>
          </button>
          <button onClick={() => setActiveTab('fav')} className={`flex items-center gap-2 py-4 transition-colors ${activeTab === 'fav' ? 'text-[#333] dark:text-[#E5E5E5] border-b border-[#333] dark:border-[#E5E5E5]' : 'text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5] border-b border-transparent'}`}>
            <span>{isKm ? 'ចំណូលចិត្ត' : 'SAVED'}</span>
            <span className="text-[10px] bg-[#E5E5E5] text-[#333] dark:bg-[#222] dark:text-[#E5E5E5] px-1.5 py-0.5 rounded-sm">{favorites.length}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
          {activeTab === 'bag' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <ShoppingBag size={24} strokeWidth={1} className="text-[#888] mb-4" />
                <p className="text-xs font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest mb-4">
                  {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty'}
                </p>
                <button onClick={() => setDrawerOpen(false)} className="px-8 py-3 text-xs uppercase tracking-widest hover:opacity-80 transition-opacity rounded-lg" style={{ backgroundColor: primaryColor, color: 'white' }}>
                  {isKm ? 'បន្តការទិញ' : 'DISCOVER'}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.cartItemId} className="flex gap-4 pb-4 border-b border-[#E5E5E5] dark:border-[#222] last:border-0">
                  <div className="w-20 h-20 shrink-0 bg-white dark:bg-[#111] p-2 border border-[#E5E5E5] dark:border-[#222]">
                    {item.imageUrl ? <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-contain" /> : <div className="w-full h-full flex items-center justify-center"><ShoppingBag size={16} className="text-[#E5E5E5]" /></div>}
                  </div>
                  <div className="flex-1 flex flex-col">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-medium text-xs text-[#333] dark:text-[#E5E5E5] line-clamp-1">{isKm && item.titleKm ? item.titleKm : item.title}</h3>
                      <button onClick={() => removeItem(item.cartItemId)} className="p-1 text-[#888] hover:text-[#333] dark:hover:text-white transition-colors"><X size={14} strokeWidth={1.5} /></button>
                    </div>
                    <p className="text-xs font-mono text-[#333] dark:text-[#E5E5E5] mt-1">${item.price.toFixed(2)}</p>
                    {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                      <p className="text-[10px] text-[#888] mt-1 uppercase tracking-widest">{Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(', ')}</p>
                    )}
                    <div className="mt-auto pt-2 flex items-center gap-4">
                      <div className="flex items-center gap-3">
                        <button onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))} className="text-[#888] hover:text-[#333] dark:hover:text-white"><Minus size={12} strokeWidth={1.5} /></button>
                        <span className="w-4 text-center font-mono text-xs">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)} className="text-[#888] hover:text-[#333] dark:hover:text-white"><Plus size={12} strokeWidth={1.5} /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <Bookmark size={24} strokeWidth={1} className="text-[#888] mb-4" />
              <p className="text-xs font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest mb-4">
                {isKm ? `អ្នកមាន ${favorites.length} ចំណូលចិត្ត` : `${favorites.length} SAVED ITEMS`}
              </p>
              <button onClick={() => { setDrawerOpen(false); router.push(isPathRouting ? `/${params.locale}${storePath(params.slug)}/favorites` : `/${params.locale}/favorites`); }} className="px-8 py-3 text-xs uppercase tracking-widest hover:opacity-80 transition-opacity rounded-lg" style={{ backgroundColor: primaryColor, color: 'white' }}>
                {isKm ? 'មើលចំណូលចិត្ត' : 'VIEW SAVED'}
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-[#E5E5E5] dark:border-[#222] bg-[#FAF9F6] dark:bg-[#0C0C0C] space-y-4">
            <div className="space-y-2 text-xs uppercase tracking-widest font-medium">
              <div className="flex justify-between text-[#888]"><span>{isKm ? 'សរុបបណ្ដោះអាសន្ន' : 'SUBTOTAL'}</span><span className="font-mono text-[#333] dark:text-[#E5E5E5]">${subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between pt-3 border-t border-[#E5E5E5] dark:border-[#222] text-[#333] dark:text-[#E5E5E5]"><span>{isKm ? 'សរុបរួម' : 'TOTAL'}</span><span className="font-mono">${subtotal.toFixed(2)}</span></div>
            </div>
            <button onClick={(e) => { e.preventDefault(); setIsCheckoutLoading(true); router.push(checkoutHref); }} disabled={isCheckoutLoading} className="w-full py-4 text-xs font-medium uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-80 transition-opacity rounded-xl" style={{ backgroundColor: primaryColor, color: 'white' }}>
              <span>{isKm ? 'បន្តការទូទាត់' : 'CHECKOUT'}</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
