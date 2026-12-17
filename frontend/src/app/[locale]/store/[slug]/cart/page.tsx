'use client';

import CartPageNeoBrutalism from './themes/CartPageNeoBrutalism';
import CartPageSkincareClean from './themes/CartPageSkincareClean';
import CartPageDefault from './themes/CartPageDefault';
import CartPageFashionEditorial from './themes/CartPageFashionEditorial';
import CartPageTechMinimal from './themes/CartPageTechMinimal';
import CartPageSoftRounded from './themes/CartPageSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function CartPageRouter(props: any) {
  const slug = props.params?.slug || props.slug || '';
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'soft-rounded':
      return <CartPageSoftRounded {...props} />;
    case 'neo-brutalism':
      return <CartPageNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <CartPageSkincareClean {...props} />;
    case 'default':
      return <CartPageDefault {...props} />;
    case 'tech-minimal':
      return <CartPageTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <CartPageFashionEditorial {...props} />;
  }
}
