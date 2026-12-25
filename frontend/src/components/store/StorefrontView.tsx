'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { catalogUrl } from '@/lib/storeCatalog';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import FreeDeliveryBanner from './FreeDeliveryBanner';
import { StoreCatalogProvider } from './StoreCatalogContext';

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

type StorefrontProduct = { _id: string; [key: string]: unknown };

export default function StorefrontViewRouter(input: any) {
  const { initialProducts, initialStore, pages, viewMode } = input;
  const [catalogResult, setCatalogResult] = useState<{ source: StorefrontProduct[]; products: StorefrontProduct[]; page: number; totalPages: number }>();
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const loadingMoreRef = useRef(false);
  const storeId = initialStore?._id;
  const discounted = viewMode === 'promotions';
  const current = catalogResult?.source === initialProducts ? catalogResult : undefined;
  const loadedPage = current?.page ?? (pages === -1 ? 0 : 1);
  const totalPages = current?.totalPages ?? pages;
  const hasMoreProducts = totalPages === -1 || (Number.isInteger(totalPages) && totalPages > loadedPage);
  const loadMoreProducts = async () => {
    if (!storeId || !initialProducts || !hasMoreProducts || loadingMoreRef.current) return false;
    loadingMoreRef.current = true;
    setLoadingMoreProducts(true);
    setCatalogError(false);
    try {
      const nextPage = loadedPage + 1;
      const response = await fetch(catalogUrl(storeId, nextPage, discounted));
      if (!response.ok) throw new Error('Catalog unavailable');
      const data = await response.json();
      setCatalogResult(previous => {
        const existing = previous && previous.source === initialProducts ? previous.products : initialProducts;
        const products = new Map<string, StorefrontProduct>();
        for (const product of existing) products.set(product._id, product);
        for (const product of data.products) products.set(product._id, product);
        const responsePages = Number.isInteger(data.totalPages) ? data.totalPages : pages;
        const resultPages = data.products.length ? responsePages : nextPage;
        return { source: initialProducts, products: [...products.values()], page: nextPage, totalPages: resultPages };
      });
      return true;
    } catch {
      setCatalogError(true);
      return false;
    } finally {
      loadingMoreRef.current = false;
      setLoadingMoreProducts(false);
    }
  };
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
      <StoreCatalogProvider value={{ hasMoreProducts, loadingMoreProducts, loadMoreProducts }}>
        {view}
      </StoreCatalogProvider>
      {catalogError && <p className="p-4 text-center text-sm text-red-600" role="status">
        {locale === 'km' ? 'មិនអាចផ្ទុកផលិតផលបន្ថែមបានទេ។ សូមសាកល្បងម្ដងទៀត។' : 'More products could not load. Try again.'}
      </p>}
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
