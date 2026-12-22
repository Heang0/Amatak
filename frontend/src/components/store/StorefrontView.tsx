'use client';

import dynamic from 'next/dynamic';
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

export default function StorefrontViewRouter(props: any) {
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
