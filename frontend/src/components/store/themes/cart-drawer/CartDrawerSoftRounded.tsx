'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useCartStore } from '@/lib/store/useCartStore';
import { useFavoritesStore } from '@/lib/store/useFavoritesStore';
import { X, Minus, Plus, Trash2, ShoppingBag, ShoppingCart, ArrowRight, Heart } from 'lucide-react';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { appendThemeParams, getBrandTextProps, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export default function CartDrawerSoftRounded({
  primaryColor = '#111111',
}: {
  primaryColor?: string;
  themeStyle?: string;
}) {
  const { items, isDrawerOpen, setDrawerOpen, removeItem, updateQuantity, getTotalPrice } = useCartStore();
  const favorites = useFavoritesStore((state) => state.favorites);
  const params = useParams<{locale:string;slug:string}>();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isKm = params.locale === 'km';
  const [activeTab, setActiveTab] = useState<'bag' | 'fav'>('bag');
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  const isPathRouting = isStorePath(pathname, params.slug);
  const basePath = isPathRouting ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;
  const checkoutHref = appendThemeParams(`${basePath}/checkout`, searchParams);

  useEffect(() => {
    if (items.length > 0) {
      router.prefetch(checkoutHref);
    }
  }, [router, checkoutHref, items.length]);
  const favoritesHref = appendThemeParams(`${basePath}/favorites`, searchParams);
  const accentColor = searchParams?.get('color') || primaryColor || '#111111';
  const brandText = getBrandTextProps(accentColor);
  const contrastText = getContrastTextColor(accentColor);

  useEffect(() => {
    if (!isCheckoutLoading) return;

    const timer = window.setTimeout(() => {
      setIsCheckoutLoading(false);
    }, 10000);

    return () => window.clearTimeout(timer);
  }, [isCheckoutLoading]);

  if (!isDrawerOpen) return null;
  const subtotal = getTotalPrice();

  return (
    <>
      <div className="cart-backdrop fixed inset-0 bg-black/40 z-[100]" onClick={() => setDrawerOpen(false)} />
      <div className="cart-panel fixed inset-y-0 right-0 w-full sm:w-[420px] bg-white dark:bg-[#0D0F14] z-[101] border-l border-gray-200 dark:border-white/10 rounded-l-[18px] flex flex-col overflow-hidden">
        <div className="h-16 flex items-center justify-between px-5 border-b border-gray-200/80 dark:border-white/10 shrink-0">
          <span className={`flex items-center gap-2 text-base font-bold ${brandText.className}`} style={brandText.style}>
            <ShoppingCart size={18} strokeWidth={2} />
            {isKm ? 'កន្ត្រករបស់អ្នក' : 'Your Bag'}
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="w-9 h-9 rounded-full border border-gray-200 dark:border-white/15 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10"
            aria-label="Close bag"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-5 pt-3 pb-3 border-b border-gray-200/80 dark:border-white/10 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('bag')}
            className={`flex-1 py-2 px-3 rounded-full text-sm font-semibold border transition-colors ${
              activeTab === 'bag'
                ? ''
                : 'bg-gray-50 dark:bg-white/[0.04] text-gray-600 dark:text-gray-300 border-gray-200/80 dark:border-white/10'
            }`}
            style={activeTab === 'bag'
              ? { backgroundColor: accentColor, color: contrastText, borderColor: accentColor }
              : undefined}
          >
            {isKm ? 'កន្ត្រក' : 'Bag'} ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('fav')}
            className={`flex-1 py-2 px-3 rounded-full text-sm font-semibold border transition-colors ${
              activeTab === 'fav'
                ? ''
                : 'bg-gray-50 dark:bg-white/[0.04] text-gray-600 dark:text-gray-300 border-gray-200/80 dark:border-white/10'
            }`}
            style={activeTab === 'fav'
              ? { backgroundColor: accentColor, color: contrastText, borderColor: accentColor }
              : undefined}
          >
            {isKm ? 'ចំណូលចិត្ត' : 'Wishlist'} ({favorites.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
          {activeTab === 'bag' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-12">
                <div className="w-16 h-16 rounded-full border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.04] flex items-center justify-center mb-4">
                  <ShoppingBag size={24} className="text-gray-400" />
                </div>
                <p className="text-sm font-bold text-gray-900 dark:text-white mb-4">
                  {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your bag is empty'}
                </p>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-6 py-2.5 rounded-full text-sm font-bold"
                  style={{ backgroundColor: accentColor, color: contrastText }}
                >
                  {isKm ? 'បន្តការទិញ' : 'Continue Shopping'}
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.cartItemId}
                  className="flex gap-3.5 p-3 rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02]"
                >
                  <div className="w-20 h-20 shrink-0 rounded-xl bg-white dark:bg-white/[0.04] border border-gray-200/60 dark:border-white/10 overflow-hidden">
                    {item.imageUrl ? (
                      <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <ShoppingBag size={20} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="font-semibold text-sm text-gray-900 dark:text-white line-clamp-1">
                        {isKm && item.titleKm ? item.titleKm : item.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.cartItemId)}
                        className="size-11 rounded-full border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-400 hover:text-rose-500 shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className={`text-sm font-bold mt-0.5 ${brandText.className}`} style={brandText.style}>${item.price.toFixed(2)}</p>
                    {item.selectedVariants && Object.keys(item.selectedVariants).length > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        {Object.entries(item.selectedVariants)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' • ')}
                      </p>
                    )}
                    <div className="mt-auto pt-2 flex items-center">
                      <div className="inline-flex items-center gap-1 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-[#14171F] px-1.5 h-8">
                        <button
                          type="button"
                          aria-label={isKm ? "បន្ថយចំនួន" : "Decrease quantity"} onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))}
                          className="cart-step w-8 h-7 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/10"
                          style={{ color: accentColor }}
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-6 text-center font-bold text-sm text-gray-900 dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={isKm ? "បង្កើនចំនួន" : "Increase quantity"} onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          className="cart-step w-8 h-7 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/10"
                          style={{ color: accentColor }}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center py-12">
              <div className="w-16 h-16 rounded-full border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.04] flex items-center justify-center mb-4">
                <Heart size={24} style={{ color: accentColor }} />
              </div>
              <p className="text-sm font-bold text-gray-900 dark:text-white mb-4">
                {isKm ? `អ្នកមាន ${favorites.length} ចំណូលចិត្ត` : `You have ${favorites.length} saved items`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  router.push(favoritesHref);
                }}
                className="px-6 py-2.5 rounded-full text-sm font-bold"
                style={{ backgroundColor: accentColor, color: contrastText }}
              >
                {isKm ? 'មើលចំណូលចិត្ត' : 'View Wishlist'}
              </button>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-4 bg-white dark:bg-[#0D0F14] border-t border-gray-200/80 dark:border-white/10 space-y-4">
            <div className="flex justify-between items-center text-base font-bold text-gray-900 dark:text-white">
              <span>{isKm ? 'សរុបរួម' : 'Total'}</span>
              <span className={brandText.className} style={brandText.style}>${subtotal.toFixed(2)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCheckoutLoading(true);
                router.push(checkoutHref);
              }}
              disabled={isCheckoutLoading}
              className="w-full h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
              style={{ backgroundColor: accentColor, color: contrastText }}
            >
              <span>{isKm ? 'បន្តការទូទាត់' : 'Proceed to Checkout'}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
