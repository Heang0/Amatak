'use client';

import CheckoutPageNeoBrutalism from './themes/CheckoutPageNeoBrutalism';
import CheckoutPageSkincareClean from './themes/CheckoutPageSkincareClean';
import CheckoutPageDefault from './themes/CheckoutPageDefault';
import CheckoutPageFashionEditorial from './themes/CheckoutPageFashionEditorial';
import CheckoutPageTechMinimal from './themes/CheckoutPageTechMinimal';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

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
