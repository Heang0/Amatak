'use client';

import dynamic from 'next/dynamic';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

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

  switch (themeStyle) {
    case 'soft-rounded':
      return <StorefrontViewSoftRounded {...props} />;
    case 'neo-brutalism':
      return <StorefrontViewNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StorefrontViewSkincareClean {...props} />;
    case 'default':
      return <StorefrontViewDefault {...props} />;
    case 'tech-minimal':
      return <StorefrontViewTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StorefrontViewFashionEditorial {...props} />;
  }
}
