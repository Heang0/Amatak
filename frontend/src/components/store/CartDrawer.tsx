'use client';

import { useParams } from 'next/navigation';
import CartDrawerNeoBrutalism from './themes/cart-drawer/CartDrawerNeoBrutalism';
import CartDrawerSkincareClean from './themes/cart-drawer/CartDrawerSkincareClean';
import CartDrawerDefault from './themes/cart-drawer/CartDrawerDefault';
import CartDrawerFashionEditorial from './themes/cart-drawer/CartDrawerFashionEditorial';
import CartDrawerTechMinimal from './themes/cart-drawer/CartDrawerTechMinimal';
import CartDrawerSoftRounded from './themes/cart-drawer/CartDrawerSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function CartDrawer(props: any) {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const themeStyle = useResolvedThemeStyle(slug, props.themeStyle || props.initialThemeStyle);

  switch (themeStyle) {
    case 'soft-rounded':
      return <CartDrawerSoftRounded {...props} />;
    case 'neo-brutalism':
      return <CartDrawerNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <CartDrawerSkincareClean {...props} />;
    case 'default':
      return <CartDrawerDefault {...props} />;
    case 'tech-minimal':
      return <CartDrawerTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <CartDrawerFashionEditorial {...props} />;
  }
}
