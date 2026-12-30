'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, CircleX, Search, SearchX, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { appendThemeParams } from '@/lib/hooks/useResolvedThemeStyle';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { getDiscountedPrice } from '@/lib/productPricing';
import ProductSalePrice from '../ProductSalePrice';

type Product = {
  _id: string; title: string; titleKm?: string; imageUrl?: string; slug?: string;
  price: number; discountPercentage?: number;
};
type Results = { products: Product[]; total: number; totalPages: number };

function Matches({ term, storeId, basePath, locale, onClose }: {
  term: string; storeId: string; basePath: string; locale: string; onClose: () => void;
}) {
  const km = locale === 'km';
  const query = useSearchParams();
  const [data, setData] = useState<Results>();
  const [page, setPage] = useState(1);
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search: term, summary: '1', imageMode: 'url', limit: '12', page: String(page) });
        const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const response = await fetch(api + '/api/products/store/' + encodeURIComponent(storeId) + '?' + params,
          { signal: controller.signal });
        if (!response.ok) throw new Error();
        const next: Results = await response.json();
        if (controller.signal.aborted) return;
        setData(prev => ({ ...next, products: [...(prev?.products || []), ...next.products] }));
        setDone(page);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, term && page === 1 ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, storeId, page, attempt]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 sm:px-5 [scrollbar-gutter:stable]">
      {data && data.products.length > 0 && <>
        <div role="status" className="mb-1 flex items-center justify-between gap-2 px-2 text-sm font-semibold">
          {term ? (km ? 'លទ្ធផលស្វែងរក' : 'Search results') : (km ? 'ផលិតផលថ្មីៗ' : 'New arrivals')}
          {term && <span className="skin-badge rounded-full px-2.5 py-0.5 text-xs">{data.total}</span>}
        </div>
        {data.products.map(p => (
          <Link prefetch={false} key={p._id} onClick={onClose}
            href={appendThemeParams(basePath + '/product/' + (p.slug || p._id), query)}
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[var(--wash)] focus-visible:bg-[var(--wash)]">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--wash)]">
              {p.imageUrl && <Image unoptimized width={64} height={64} src={getOptimizedImageUrl(p.imageUrl, 150)} alt="" className="size-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="mb-1 line-clamp-2 text-sm font-medium leading-6 [overflow-wrap:anywhere]">{km && p.titleKm || p.title}</h3>
              <ProductSalePrice price={getDiscountedPrice(p.price, p.discountPercentage)} originalPrice={p.price}
                discountPercentage={p.discountPercentage} locale={locale} priceClassName="text-sm font-bold text-[var(--skin-accent)]" />
            </div>
            <ChevronRight size={17} className="shrink-0 opacity-50" />
          </Link>
        ))}
      </>}
      {failed ? (
        <div role="alert" className="py-8 text-center text-sm">
          <p>{km ? 'មិនអាចផ្ទុកផលិតផលបានទេ' : 'Could not load products'}</p>
          <button className="skin-cta mt-4 rounded-xl px-5 py-3" onClick={() => { setFailed(false); retry(n => n + 1); }}>
            {km ? 'សាកល្បងម្តងទៀត' : 'Try again'}
          </button>
        </div>
      ) : done < page ? (
        <div role="status" className="space-y-3 p-2">
          <span className="sr-only">{km ? 'កំពុងស្វែងរក' : 'Searching'}</span>
          {[1,2,3].map(n => <div key={n} className="h-16 rounded-xl bg-[var(--wash)] motion-safe:animate-pulse" />)}
        </div>
      ) : !data?.products.length ? (
        <div role="status" className="py-10 text-center text-sm">
          <SearchX size={30} className="mx-auto mb-3 text-[var(--skin-accent)]" />
          <p className="font-semibold">{km ? 'រកមិនឃើញផលិតផល' : 'No products found'}</p>
          {term && <p className="mt-2 opacity-70">{km ? 'សូមសាកល្បងពាក្យផ្សេងទៀត' : 'Try another name or SKU.'}</p>}
        </div>
      ) : page < data.totalPages && (
        <button className="mt-3 w-full rounded-xl border border-[var(--line)] py-3 text-sm font-semibold hover:bg-[var(--wash)]"
          onClick={() => setPage(page + 1)}>{km ? 'មើលបន្ថែម' : 'Show more'}</button>
      )}
    </div>
  );
}

export default function SkincareSearch(props: { storeId: string; basePath: string; locale: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [viewport, setViewport] = useState<{ height: number; offsetTop: number } | null>(null);
  const km = props.locale === 'km';
  const label = km ? 'ស្វែងរកផលិតផល' : 'Search products';
  useLayoutEffect(() => {
    const modal = dialog.current!;
    const root = document.documentElement;
    const { overflow, scrollbarGutter, paddingRight } = root.style;
    const gap = window.innerWidth - root.clientWidth;
    if (gap > 0) {
      if (CSS.supports('scrollbar-gutter: stable')) root.style.scrollbarGutter = 'stable';
      else root.style.paddingRight = (parseFloat(getComputedStyle(root).paddingRight) + gap) + 'px';
    }
    root.style.overflow = 'hidden';
    modal.showModal();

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
      modal.close();
      Object.assign(root.style, { overflow, scrollbarGutter, paddingRight });
    };
  }, []);

  const dialogStyle = viewport
    ? {
        top: `${Math.max(12, Math.round(viewport.offsetTop + 12))}px`,
        maxHeight: `${Math.max(220, Math.round(viewport.height - 24))}px`,
      }
    : undefined;

  return (
    <dialog ref={dialog} aria-label={label} onCancel={props.onClose}
      onClick={e => { if (e.target === e.currentTarget) props.onClose(); }}
      style={dialogStyle}
      className="fixed inset-x-0 bottom-auto top-3 mx-auto my-0 flex w-[calc(100%-1.5rem)] max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 p-3.5 sm:p-5">
          <div className="skin-search-field flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border pl-3 pr-1">
            <Search size={19} />
            <input ref={input} type="search" aria-label={label} placeholder={label} value={value} enterKeyHint="search"
              onChange={e => setValue(e.target.value)} className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
            <button disabled={!value} aria-label={km ? 'សម្អាត' : 'Clear search'} className="grid size-10 shrink-0 place-items-center disabled:invisible"
              onClick={() => { setValue(''); input.current?.focus({ preventScroll: true }); }}><CircleX size={17} className="opacity-60" /></button>
          </div>
          <button onClick={props.onClose} aria-label={km ? 'បិទ' : 'Close search'}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--line)] hover:bg-[var(--wash)]"><X size={19} /></button>
        </div>
        <Matches key={value.trim()} term={value.trim()} {...props} />
      </div>
    </dialog>
  );
}
