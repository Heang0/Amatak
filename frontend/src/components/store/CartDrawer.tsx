'use client';



import { useLayoutEffect, useRef } from 'react';
import { useCartStore } from '@/lib/store/useCartStore';
import { useParams, usePathname } from 'next/navigation';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

import CartDrawerNeoBrutalism from './themes/cart-drawer/CartDrawerNeoBrutalism';
import CartDrawerSkincareClean from './themes/cart-drawer/CartDrawerSkincareClean';
import CartDrawerDefault from './themes/cart-drawer/CartDrawerDefault';
import CartDrawerFashionEditorial from './themes/cart-drawer/CartDrawerFashionEditorial';
import CartDrawerTechMinimal from './themes/cart-drawer/CartDrawerTechMinimal';
import CartDrawerSoftRounded from './themes/cart-drawer/CartDrawerSoftRounded';

export default function CartDrawer(props: any) {
  const params = useParams();
  const pathname = usePathname();
  const previousPathname = useRef(pathname);

  useLayoutEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      useCartStore.getState().setDrawerOpen(false);
    }
  }, [pathname]);
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const themeStyle = useResolvedThemeStyle(slug, props.themeStyle || props.initialThemeStyle);

  const open = useCartStore(state => state.isDrawerOpen);


  useLayoutEffect(() => {
    if (!open) return;

    // Keep the layout width unchanged before the drawer's first paint.
    const root = document.documentElement;
    const { overflow, scrollbarGutter, paddingRight } = root.style;
    const gap = window.innerWidth - root.clientWidth;
    if (gap > 0) {
      if (CSS.supports('scrollbar-gutter: stable')) {
        root.style.scrollbarGutter = 'stable';
      } else {
        root.style.paddingRight = (parseFloat(getComputedStyle(root).paddingRight) + gap) + 'px';
      }
    }
    root.style.overflow = 'hidden';

    return () => {
      Object.assign(root.style, { overflow, scrollbarGutter, paddingRight });
    };
  }, [open]);

  if (!open) return null;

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
