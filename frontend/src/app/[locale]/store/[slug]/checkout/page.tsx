'use client';

import dynamic from 'next/dynamic';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

const loading = () => <div aria-busy="true" className="mx-auto my-6 h-80 max-w-3xl animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />;
const CheckoutPageNeoBrutalism = dynamic(() => import('./themes/CheckoutPageNeoBrutalism'), { loading });
const CheckoutPageSkincareClean = dynamic(() => import('./themes/CheckoutPageSkincareClean'), { loading });
const CheckoutPageDefault = dynamic(() => import('./themes/CheckoutPageDefault'), { loading });
const CheckoutPageFashionEditorial = dynamic(() => import('./themes/CheckoutPageFashionEditorial'), { loading });
const CheckoutPageTechMinimal = dynamic(() => import('./themes/CheckoutPageTechMinimal'), { loading });

export default function CheckoutPageRouter(props: any) {
  const slug = props.params?.slug || props.slug || '';
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'neo-brutalism':
      return <CheckoutPageNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <CheckoutPageSkincareClean {...props} />;
    case 'soft-rounded':
    case 'default':
      return <CheckoutPageDefault {...props} />;
    case 'tech-minimal':
      return <CheckoutPageTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <CheckoutPageFashionEditorial {...props} />;
  }
}
