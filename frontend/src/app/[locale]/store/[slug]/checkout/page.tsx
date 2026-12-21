'use client';

import dynamic from 'next/dynamic';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

const loading = () => <div aria-busy="true" className="mx-auto my-6 h-80 max-w-3xl animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />;
const CheckoutPageNeoBrutalism = dynamic(() => import('./themes/CheckoutPageNeoBrutalism'), { loading });
const CheckoutPageSkincareClean = dynamic(() => import('./themes/CheckoutPageSkincareClean'), { loading });
const CheckoutPageDefault = dynamic(() => import('./themes/CheckoutPageDefault'), { loading });
const CheckoutPageFashionEditorial = dynamic(() => import('./themes/CheckoutPageFashionEditorial'), { loading });
const CheckoutPageTechMinimal = dynamic(() => import('./themes/CheckoutPageTechMinimal'), { loading });

import { useParams } from 'next/navigation';
export default function CheckoutPageRouter() {
  const params = useParams<{ slug:string; locale:string }>();
  const slug = params.slug;
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'neo-brutalism':
      return <CheckoutPageNeoBrutalism params={params} />;
    case 'skincare-clean':
      return <CheckoutPageSkincareClean params={params} />;
    case 'soft-rounded':
    case 'default':
      return <CheckoutPageDefault params={params} />;
    case 'tech-minimal':
      return <CheckoutPageTechMinimal params={params} />;
    case 'fashion-editorial':
    default:
      return <CheckoutPageFashionEditorial params={params} />;
  }
}
