'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { ArrowRight, Heart, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { isStorePath, storePath } from '@/lib/storePath';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useCartStore } from '@/lib/store/useCartStore';

export default function CartDrawerSkincareClean() {
  const { items, setDrawerOpen, removeItem, updateQuantity, getTotalPrice } = useCartStore();
  const { locale, slug } = useParams<{ locale: string; slug: string }>();
  const pathname = usePathname();
  const query = useSearchParams();
  const base = '/' + locale + (isStorePath(pathname, slug) ? storePath(slug) : '');
  const href = (path: string) => appendThemeParams(base + path, query);
  const tr = (en: string, km: string) => locale === 'km' ? km : en;
  const money = (amount: number) => '$' + amount.toFixed(2);
  const close = () => setDrawerOpen(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const quantities = new Map<string, number>();
  let count = 0;
  for (const item of items) {
    count += item.quantity;
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);

  const action = 'skin-cta flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold';
  return (
    <dialog ref={dialog} id="skin-cart" aria-labelledby="skin-cart-heading" onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      className="cart-panel skin-cart-panel fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full rounded-none md:w-[26rem] md:rounded-l-[18px] max-w-none overflow-hidden text-[var(--ink)] shadow-2xl backdrop:bg-black/35">
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <ShoppingBag size={21} className="text-[var(--skin-accent)]" />
          <h2 className="text-base font-semibold" id="skin-cart-heading">{tr('Shopping bag', 'កន្ត្រករបស់អ្នក')}</h2>
          <span aria-live="polite" className="skin-badge rounded-full px-2 py-0.5 text-xs font-semibold">{count}</span>
          <button type="button" onClick={close} aria-label={tr('Close bag', 'បិទកន្ត្រក')}
            className="ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-[var(--wash)]"><X size={18} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
          {items.length ? (
            <ul className="divide-y divide-[var(--line)]">
              {items.map(item => {
                const name = locale === 'km' && item.titleKm || item.title;
                const atLimit = item.stock !== undefined && (quantities.get(item.productId) ?? 0) >= item.stock;
                const variants = Object.entries(item.selectedVariants || {}).map(([key, value]) => key + ': ' + value);
                const product = href('/product/' + encodeURIComponent(item.productId));
                return (
                  <li key={item.cartItemId} className="flex items-start gap-3 py-4">
                    <Link href={product} onClick={close} aria-label={name} prefetch={false}
                      className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--wash)] min-[375px]:size-20">
                      {item.imageUrl ? <Image unoptimized width={80} height={80} src={getOptimizedImageUrl(item.imageUrl, 150)}
                        alt="" className="size-full object-cover" /> : <ShoppingBag size={22} className="opacity-40" />}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-1">
                        <Link href={product} onClick={close} prefetch={false}
                          className="flex-1 text-sm font-semibold leading-6 [overflow-wrap:anywhere]">{name}</Link>
                        <button type="button" aria-label={tr('Remove ', 'លុប ') + name} onClick={() => removeItem(item.cartItemId)}
                          className="-mr-2 -mt-2 grid size-10 shrink-0 place-items-center rounded-full opacity-65 hover:bg-[var(--wash)] hover:text-red-600 hover:opacity-100">
                          <Trash2 size={16} />
                        </button>
                      </div>
                      {variants.length > 0 && <p className="text-xs leading-5 opacity-70 [overflow-wrap:anywhere]">{variants.join(' · ')}</p>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--wash)]">
                          <button type="button" aria-label={tr('Decrease quantity', 'បន្ថយចំនួន') + ' ' + name}
                            disabled={item.quantity <= 1} onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                            className="grid size-9 place-items-center disabled:opacity-30"><Minus size={15} /></button>
                          <output className="min-w-6 text-center text-sm font-semibold tabular-nums">{item.quantity}</output>
                          <button type="button" aria-label={tr('Increase quantity', 'បង្កើនចំនួន') + ' ' + name}
                            disabled={atLimit} onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                            className="grid size-9 place-items-center disabled:opacity-30"><Plus size={15} /></button>
                        </div>
                        <strong className="text-sm tabular-nums text-[var(--skin-accent)]">{money(item.price * item.quantity)}</strong>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex min-h-full flex-col items-center justify-center py-8 text-center">
              <div className="mb-4 grid size-20 place-items-center rounded-full bg-[var(--wash)] text-[var(--skin-accent)]">
                <ShoppingBag size={32} strokeWidth={1.5} />
              </div>
              <p className="mb-5 text-lg font-semibold">{tr('Your bag is empty', 'កន្ត្រករបស់អ្នកទទេ')}</p>
              <Link href={href('/products')} onClick={close} className={action}>
                {tr('Browse products', 'មើលផលិតផល')} <ArrowRight size={17} />
              </Link>
            </div>
          )}
        </div>
        <footer className="shrink-0 border-t border-[var(--line)] px-4 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {items.length > 0 && <>
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span>{tr('Subtotal', 'សរុបបណ្ដោះអាសន្ន')}</span>
              <output className="text-lg tabular-nums">{money(getTotalPrice())}</output>
            </div>
            <p className="mb-4 mt-1 text-xs leading-5 opacity-70">{tr('Delivery is calculated at checkout.', 'ថ្លៃដឹកជញ្ជូននឹងត្រូវគណនានៅពេលទូទាត់។')}</p>
            <Link href={href('/checkout')} onClick={close} className={action}>
              {tr('Checkout', 'បន្តការទូទាត់')} <ArrowRight size={17} />
            </Link>
          </>}
          <div className="flex items-center justify-center gap-3 text-sm font-medium">
            {items.length > 0 && <>
              <Link href={href('/cart')} onClick={close} className="flex min-h-11 items-center gap-2">
                <ShoppingBag size={16} />{tr('View bag', 'មើលកន្ត្រក')}
              </Link>
              <span className="h-4 w-px bg-[var(--line)]" />
            </>}
            <Link href={href('/favorites')} onClick={close} className="flex min-h-11 items-center gap-2">
              <Heart size={16} />{tr('Favorites', 'ចំណូលចិត្ត')}
            </Link>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
