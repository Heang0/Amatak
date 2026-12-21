'use client';

import { Fragment, useRef, useState } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';

export type CatalogFilters = { min: string; max: string; brands: string[] };
export const emptyFilters: CatalogFilters = { min: '', max: '', brands: [] };

export function productBrands(product: any): string[] {
  const values = (Array.isArray(product.variants) ? product.variants : [])
    .filter((variant: any) => /^(brand|brands|ម៉ាក|ម៉ាកផលិតផល|យីហោ)$/i.test(String(variant?.name ?? '').trim()))
    .flatMap((variant: any) => variant.options);
  return [product.brand, ...values].filter((v): v is string => typeof v === 'string' && !!v.trim()).map(v => v.trim());
}

export default function CatalogFilterDrawer({ km, brands, value, apply, clear }: {
  km: boolean;
  brands: string[];
  value: CatalogFilters;
  apply: (filters: CatalogFilters) => void;
  clear: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(value);
  const invalid = !!draft.min && !!draft.max && Number(draft.min) > Number(draft.max);
  const count = value.brands.length + Number(!!(value.min || value.max));
  const title = km ? 'តម្រង' : 'Filter';
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={title}
      className="catalog-control relative shrink-0 h-11 px-3.5 md:px-4 rounded-xl border inline-flex items-center gap-2 text-sm font-medium outline-none focus:outline-none focus-visible:ring-0"
      onClick={() => { setDraft(value); dialog.current?.showModal(); }}>
      <SlidersHorizontal size={17} /><span className="hidden min-[375px]:inline">{title}</span>
      {count > 0 && <span className="catalog-active absolute -top-2 -right-2 rounded-full px-1.5 text-xs">{count}</span>}
    </button>
    <dialog ref={dialog} aria-labelledby="catalog-filter-title"
      className="catalog-drawer fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 outline-none backdrop:bg-black/40"
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <form className="catalog-panel ml-auto flex h-full w-full max-w-[min(88vw,24rem)] flex-col overflow-hidden rounded-l-2xl border-l shadow-2xl" onSubmit={e => {
        e.preventDefault();
        if (invalid) return;
        apply(draft);
        dialog.current?.close();
      }}>
        <header className="flex shrink-0 items-center justify-between px-5 py-4 border-b">
          <h2 id="catalog-filter-title" className="text-lg font-semibold">{title}</h2>
          <button type="button" className="grid size-10 place-items-center rounded-full border bg-transparent outline-none" aria-label={km ? 'បិទ' : 'Close'} onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
          <section className="rounded-xl border p-4 shadow-sm">
            <h3 className="flex justify-between font-semibold mb-3">{km ? 'ចន្លោះតម្លៃ' : 'Price range'}<span>$</span></h3>
            <div className="flex items-end gap-2">
              {(['min','max'] as const).map(field =>
                <Fragment key={field}>
                {field === 'max' && <span className="leading-10">-</span>}
                <label className="flex-1 min-w-0 text-xs font-medium">
                  {field === 'min' ? (km ? 'អប្បបរមា' : 'Min') : (km ? 'អតិបរមា' : 'Max')}
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={draft[field]}
                    onChange={e => setDraft({...draft, [field]: e.target.value})}
                    className="mt-1.5 block w-full rounded-md border bg-transparent px-2 h-10 text-sm" />
                </label>
                </Fragment>
              )}
            </div>
            {invalid && <p role="alert" className="mt-2 text-sm">{km ? 'តម្លៃអប្បបរមាត្រូវតូចជាង ឬស្មើអតិបរមា' : 'Minimum must be at or below maximum.'}</p>}
          </section>
          <section className="rounded-xl border p-4 shadow-sm">
            <h3 className="font-semibold mb-3">{km ? 'ម៉ាក' : 'Brands'}</h3>
            <div className="max-h-60 overflow-y-auto overscroll-contain flex flex-wrap gap-2">
              {!brands.length && <p className="text-sm opacity-60">{km ? 'មិនទាន់មានម៉ាក' : 'No brands listed yet'}</p>}
              {brands.map(brand => {
                const selected = draft.brands.includes(brand);
                return <button key={brand} type="button" aria-pressed={selected}
                  className="catalog-control px-3 py-2 rounded-lg border text-xs font-medium break-words outline-none"
                  onClick={() => setDraft({...draft, brands: selected ? draft.brands.filter(b => b !== brand) : [...draft.brands, brand]})}>
                  {brand}
                </button>;
              })}
            </div>
          </section>
        </div>
        <footer className="shrink-0 p-4 border-t grid grid-cols-2 gap-3">
          <button type="button" className="rounded-xl py-3 px-4 border text-sm font-medium inline-flex items-center justify-center gap-1.5"
            onClick={() => { clear(); dialog.current?.close(); }}>
            <X size={15} className="shrink-0" />{km ? 'សម្អាតតម្រង' : 'Clear All Filters'}
          </button>
          <button type="submit" disabled={invalid}
            className="catalog-active rounded-xl py-3 px-4 text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
            <Check size={16} />{km ? 'អនុវត្ត' : 'Apply'}
          </button>
        </footer>
      </form>
    </dialog>
  </>;
}
