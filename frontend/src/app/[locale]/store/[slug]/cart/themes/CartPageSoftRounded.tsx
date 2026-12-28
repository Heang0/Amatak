'use client';

import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';

import { useState, useEffect } from 'react';
import { useCartStore } from '@/lib/store/useCartStore';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { ShoppingBag, Trash2, Minus, Plus, ArrowRight } from 'lucide-react';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';

export default function CartPageSoftRounded({ params }: { params: { slug: string; locale: string } }) {
  const { items, removeItem, updateQuantity, getTotalPrice } = useCartStore();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isKm = params.locale === 'km';
  const isPathRouting = isStorePath(pathname, params.slug);
  const basePath = isPathRouting ? `/${params.locale}${storePath(params.slug)}` : `/${params.locale}`;
  const storeHomeHref = appendThemeParams(basePath, searchParams);
  const checkoutHref = appendThemeParams(`${basePath}/checkout`, searchParams);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || items.length === 0) return;

    const timer = window.setTimeout(() => {
      router.prefetch(checkoutHref);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [mounted, items.length, router, checkoutHref]);

  if (!mounted) return null;

  return (
    <div className="bg-white dark:bg-[#0D0F14] min-h-[75vh] pb-16 lg:pb-24">
      <div className="w-full max-w-none mx-auto px-3 py-6 lg:py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
            {isKm ? 'កន្ត្រកទំនិញ' : 'Your Bag'} ({items.reduce((sum, item) => sum + item.quantity, 0)})
          </h1>
          <Link href={storeHomeHref} className="text-sm font-semibold text-gray-700 dark:text-gray-300 hover:opacity-75">
            {isKm ? 'បន្តការទិញទំនិញ' : 'Continue Shopping'}
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="py-16 px-6 rounded-[18px] border border-gray-200/80 dark:border-white/10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full border border-gray-200 dark:border-white/15 mx-auto flex items-center justify-center bg-gray-50 dark:bg-white/[0.04]">
              <ShoppingBag size={24} className="text-gray-400" />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isKm ? 'កន្ត្រករបស់អ្នកទទេ' : 'Your shopping bag is currently empty.'}
            </p>
            <Link
              href={storeHomeHref}
              className="inline-block px-6 py-3 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold"
            >
              {isKm ? 'រុករកទំនិញ' : 'Browse Products'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-8 space-y-3">
              {items.map((item) => (
                <div
                  key={item.cartItemId}
                  className="flex gap-3 p-3 sm:p-4 rounded-[20px] shadow-sm border border-gray-100 dark:border-white/10 bg-white dark:bg-white/[0.02]"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-gray-200/60 dark:border-white/10 bg-white dark:bg-white/[0.04] shrink-0">
                    {item.imageUrl && <img src={getOptimizedImageUrl(item.imageUrl, 150)} alt={item.title} className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-2 leading-relaxed break-words">
                        {isKm && item.titleKm ? item.titleKm : item.title}
                      </h3>
                      <button
                        type="button"
                        aria-label={isKm ? 'លុបចេញ' : 'Remove item'}
                        onClick={() => removeItem(item.cartItemId)}
                        className="w-8 h-8 rounded-full border border-gray-200 dark:border-white/15 flex items-center justify-center text-gray-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="text-sm font-bold mt-0.5 text-gray-900 dark:text-white">${item.price.toFixed(2)}</p>
                    <div className="mt-auto pt-2 flex flex-wrap gap-2 items-center justify-between">
                      <div className="inline-flex items-center gap-1 rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-[#14171F] px-0.5 h-10">
                        <button
                          type="button"
                          aria-label={isKm ? 'បន្ថយចំនួន' : 'Decrease quantity'}
                          onClick={() => updateQuantity(item.cartItemId, Math.max(1, item.quantity - 1))}
                          className="w-9 h-9 rounded-full flex items-center justify-center"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={isKm ? 'បន្ថែមចំនួន' : 'Increase quantity'}
                          onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          className="w-9 h-9 rounded-full flex items-center justify-center"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4 lg:sticky lg:top-24 bg-gray-50 dark:bg-white/[0.04] p-4 lg:p-6 rounded-[22px] border border-gray-200/80 dark:border-white/10 space-y-4">
              <div className="flex justify-between text-base font-bold text-gray-900 dark:text-white">
                <span>{isKm ? 'តម្លៃសរុប' : 'Subtotal'}</span>
                <span className="text-gray-900 dark:text-white">${getTotalPrice().toFixed(2)}</span>
              </div>
              <button
                type="button"
                onClick={() => router.push(checkoutHref)}
                className="w-full h-12 rounded-full bg-black dark:bg-white text-white dark:text-black text-sm font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
              >
                <span>{isKm ? 'បន្តទៅការទូទាត់' : 'Proceed to Checkout'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
