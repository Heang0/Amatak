'use client';

import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import Link from 'next/link';
import { useEffect } from 'react';
import { prepareSkincareCheckout } from '@/lib/checkoutStore';
import { useSearchParams, usePathname } from 'next/navigation';
import { ShoppingBag, X, Minus, Plus } from 'lucide-react';

export default function CartPageSkincareClean({ params }: { params: { slug: string, locale: string } }) {
  const { _hasHydrated, items, removeItem, updateQuantity, getTotalPrice } = useCartStore();
  const hasItems = items.length > 0;
  useEffect(() => {
    if (hasItems) prepareSkincareCheckout(params.slug);
  }, [hasItems, params.slug]);
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isKm = params.locale === 'km';
  const isPathRouting = isStorePath(pathname, params.slug);
  const storeHomeHref = appendThemeParams(isPathRouting ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`, searchParams);
  const checkoutHref = appendThemeParams((isKm ? '' : '/en') + (isPathRouting ? storePath(params.slug) : '') + '/checkout', searchParams);

  const text = {
    shoppingBag: isKm ? 'កន្ត្រកទំនិញ' : 'SHOPPING BAG',
    continueShopping: isKm ? 'បន្តការទិញទំនិញ' : 'CONTINUE SHOPPING',
    cartEmpty: isKm ? 'កន្ត្រករបស់អ្នកទំនេរ' : 'YOUR SHOPPING BAG IS EMPTY',
    cartEmptyDesc: isKm ? 'មិនទាន់មានទំនិញណាមួយនៅក្នុងកន្ត្រកនៅឡើយទេ។' : 'You currently have no items in your shopping bag.',
    startShopping: isKm ? 'រុករកទំនិញ' : 'DISCOVER COLLECTION',
    subtotal: isKm ? 'តម្លៃសរុប' : 'SUBTOTAL',
    proceedCheckout: isKm ? 'បន្តទៅការទូទាត់' : 'PROCEED TO CHECKOUT',
  };

  if (!_hasHydrated) return null;
  if (items.length === 0) {
    return (
      <div className="skin-profile-page w-full mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-20 min-h-[70vh] font-sans">
        <div className="flex items-center justify-between py-4 border-b border-[var(--line)] mb-8">
          <h1 className="text-sm font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest flex items-center gap-2">
            <span>{text.shoppingBag}</span>
            <span className="bg-[#333] text-[#FAF9F6] dark:bg-[#E5E5E5] dark:text-[#0C0C0C] px-2 py-0.5 rounded-sm text-[10px]">0</span>
          </h1>
          <Link href={storeHomeHref} className="text-[11px] font-medium text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5] uppercase tracking-widest transition-colors border-b border-transparent hover:border-[#333] dark:hover:border-[#E5E5E5]">
            {text.continueShopping}
          </Link>
        </div>
        <div className="max-w-md mx-auto py-20 px-8 text-center space-y-6">
          <ShoppingBag size={32} strokeWidth={1} className="text-[#888] mx-auto" />
          <div>
            <h2 className="text-sm font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest mb-3">{text.cartEmpty}</h2>
            <p className="text-xs text-[#888]">{text.cartEmptyDesc}</p>
          </div>
          <Link href={storeHomeHref} className="inline-block px-10 py-3 rounded-xl text-xs font-medium uppercase tracking-widest hover:opacity-80 transition-opacity" style={{ backgroundColor: 'var(--skin-accent)', color: 'var(--skin-contrast)' }}>
            {text.startShopping}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="skin-profile-page w-full mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-20 min-h-[70vh] font-sans">
      <div className="flex items-center justify-between py-4 border-b border-[#E5E5E5] dark:border-[#222] mb-8">
        <h1 className="text-sm font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest flex items-center gap-3">
          <span>{text.shoppingBag}</span>
          <span className="text-[11px] bg-[#333] text-[#FAF9F6] dark:bg-[#E5E5E5] dark:text-[#0C0C0C] px-2 py-1 rounded-sm">{items.reduce((acc, i) => acc + i.quantity, 0)} ITEMS</span>
        </h1>
        <Link href={storeHomeHref} className="text-[11px] font-medium text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5] uppercase tracking-widest transition-colors border-b border-transparent hover:border-[#333] dark:hover:border-[#E5E5E5]">
          {text.continueShopping}
        </Link>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 flex flex-col">
          {items.map((item) => (
            <div key={item.cartItemId} className="py-6 flex gap-6 items-start border-b border-[#E5E5E5] dark:border-[#222] first:pt-0">
              <div className="w-24 sm:w-28 aspect-square bg-white dark:bg-[#111] p-3 border border-[#E5E5E5] dark:border-[#222] shrink-0">
                {item.imageUrl ? <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-contain" /> : <div className="w-full h-full flex items-center justify-center"><ShoppingBag size={24} className="text-[#888]" strokeWidth={1}/></div>}
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <div className="flex justify-between items-start gap-4">
                  <h3 className="font-medium text-[#333] dark:text-[#E5E5E5] text-sm sm:text-base leading-snug">{isKm && item.titleKm ? item.titleKm : item.title}</h3>
                  <button onClick={() => removeItem(item.cartItemId)} className="p-1 text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5] transition-colors"><X size={16} strokeWidth={1.5} /></button>
                </div>
                {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                  <div className="text-[11px] text-[#888] mt-2 uppercase tracking-widest">
                    {Object.entries(item.selectedVariants).map(([k, v]) => `${k}: ${v}`).join(' | ')}
                  </div>
                )}
                <div className="mt-6 flex flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <button onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))} className="text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5]"><Minus size={14} strokeWidth={1.5} /></button>
                    <span className="w-6 text-center font-mono text-[#333] dark:text-[#E5E5E5] text-sm">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)} className="text-[#888] hover:text-[#333] dark:hover:text-[#E5E5E5]"><Plus size={14} strokeWidth={1.5} /></button>
                  </div>
                  <span className="font-mono text-[#333] dark:text-[#E5E5E5] text-base">${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-4 p-8 bg-white dark:bg-[#111] border border-[#E5E5E5] dark:border-[#222] rounded-2xl space-y-6">
          <h2 className="text-xs font-medium text-[#333] dark:text-[#E5E5E5] uppercase tracking-widest pb-4 border-b border-[#E5E5E5] dark:border-[#222]">Order Summary</h2>
          <div className="space-y-4 text-xs font-medium text-[#888] uppercase tracking-widest">
            <div className="flex justify-between items-center"><span>{text.subtotal}</span><span className="font-mono text-[#333] dark:text-[#E5E5E5]">${getTotalPrice().toFixed(2)}</span></div>
            <div className="flex justify-between items-center"><span>Shipping</span><span>At checkout</span></div>
          </div>
          <div className="pt-6 border-t border-[#E5E5E5] dark:border-[#222] flex justify-between items-end text-[#333] dark:text-[#E5E5E5]">
            <span className="text-xs font-medium uppercase tracking-widest">Total</span>
            <span className="text-2xl font-mono">${getTotalPrice().toFixed(2)}</span>
          </div>
          <Link href={checkoutHref} prefetch={true} className="block text-center w-full py-4 mt-2 rounded-xl text-xs font-medium uppercase tracking-widest hover:opacity-80 transition-opacity" style={{ backgroundColor: 'var(--skin-accent)', color: 'var(--skin-contrast)' }}>
            {text.proceedCheckout}
          </Link>
        </div>
      </div>
    </div>
  );
}
