'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { catalogUrl } from '@/lib/storeCatalog';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import FreeDeliveryBanner from './FreeDeliveryBanner';

const loading = () => (
  <div className="min-h-[70vh] animate-pulse">
    <div className="h-52 sm:h-72 bg-gray-200 dark:bg-white/10" />
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="aspect-square bg-gray-200 dark:bg-white/10" />
      ))}
    </div>
  </div>
);

const StorefrontViewNeoBrutalism = dynamic(() => import('./themes/StorefrontViewNeoBrutalism'), { loading });
const StorefrontViewSkincareClean = dynamic(() => import('./themes/StorefrontViewSkincareClean'), { loading });
const StorefrontViewDefault = dynamic(() => import('./themes/StorefrontViewDefault'), { loading });
const StorefrontViewFashionEditorial = dynamic(() => import('./themes/StorefrontViewFashionEditorial'), { loading });
const StorefrontViewTechMinimal = dynamic(() => import('./themes/StorefrontViewTechMinimal'), { loading });
const StorefrontViewSoftRounded = dynamic(() => import('./themes/StorefrontViewSoftRounded'), { loading });

export default function StorefrontViewRouter(input: any) {
  const { initialProducts, initialStore, pages, viewMode } = input;
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ source: any[]; products: any[]; failed: boolean }>();
  const storeId = initialStore?._id;
  const discounted = viewMode === 'promotions';
  // Render the first batch immediately. Existing sort/filter controls need the
  // complete collection, so finish loading it off the initial render path.
  useEffect(() => {
    if (!storeId || !initialProducts || !Number.isInteger(pages) || pages === 0 || pages === 1) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function completeCatalog() {
      const products = new Map(initialProducts.map((item: any) => [item._id, item]));
      try {
        for (let page = pages === -1 ? 1 : 2; ; page++) {
          const res = await fetch(catalogUrl(storeId, page, discounted), { signal });
          if (!res.ok) throw new Error('Catalog unavailable');
          const data = await res.json();
          if (signal.aborted) return;
          for (const item of data.products) products.set(item._id, item);
          if (!data.products.length || !Number.isInteger(data.totalPages) || page >= data.totalPages) break;
        }
        setResult({ source: initialProducts, products: [...products.values()], failed: false });
      } catch {
        if (!signal.aborted) setResult({ source: initialProducts, products: [...products.values()], failed: true });
      }
    }
    completeCatalog();
    return () => controller.abort();
  }, [initialProducts, pages, storeId, discounted, attempt]);
  const current = result?.source === initialProducts ? result : undefined;
  const props = { ...input, initialProducts: current?.products ?? initialProducts };
  const slug = props.params?.slug || props.slug || '';
  const initialTheme = props.initialStore?.branding?.themeStyle || props.themeStyle;
  const themeStyle = useResolvedThemeStyle(slug, initialTheme);
  const withBottomBanner = ['default', 'neo-brutalism', 'skincare-clean', 'soft-rounded', 'tech-minimal'].includes(themeStyle);
  const locale = props.params?.locale || props.locale || 'en';
  const primaryColor = props.initialStore?.branding?.primaryColor || '#111111';

  let view;
  switch (themeStyle) {
    case 'soft-rounded':
      view = <StorefrontViewSoftRounded {...props} />;
      break;
    case 'neo-brutalism':
      view = <StorefrontViewNeoBrutalism {...props} />;
      break;
    case 'skincare-clean':
      view = <StorefrontViewSkincareClean {...props} />;
      break;
    case 'default':
      view = <StorefrontViewDefault {...props} />;
      break;
    case 'tech-minimal':
      view = <StorefrontViewTechMinimal {...props} />;
      break;
    case 'fashion-editorial':
    default:
      view = <StorefrontViewFashionEditorial {...props} />;
      break;
  }

  return (
    <>
      {view}
      {!current && (pages > 1 || pages === -1) && <div role="status" className="p-4 text-center text-sm">
        {locale === 'km' ? 'កំពុងផ្ទុកផលិតផល…' : 'Loading products…'}
      </div>}
      {current?.failed && <div className="p-4 text-center" role="status">
        <button type="button" className="min-h-11 px-4 underline" onClick={() => { setResult(undefined); retry(n => n + 1); }}>
          {locale === 'km' ? 'មិនអាចផ្ទុកផលិតផលទាំងអស់បានទេ។ សាកល្បងម្ដងទៀត' : 'Some products could not load. Retry'}
        </button>
      </div>}
      {withBottomBanner && (
        <div className={themeStyle === 'skincare-clean' ? 'skin-content mt-8 empty:hidden' : 'px-3 sm:px-5 lg:px-6 pb-6'}>
          <FreeDeliveryBanner
            className={themeStyle === 'skincare-clean' ? 'justify-center rounded-xl border border-[var(--line)] p-4' : ''}
            deliverySettings={props.initialStore?.deliverySettings}
            locale={locale}
            primaryColor={primaryColor}
            themeStyle={themeStyle}
          />
        </div>
      )}
    </>
  );
}
