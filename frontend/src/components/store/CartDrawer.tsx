'use client';

import dynamic from 'next/dynamic';

import { useLayoutEffect } from 'react';
import { useCartStore } from '@/lib/store/useCartStore';
import { useParams } from 'next/navigation';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

const CartDrawerNeoBrutalism = dynamic(() => import('./themes/cart-drawer/CartDrawerNeoBrutalism'));
const CartDrawerSkincareClean = dynamic(() => import('./themes/cart-drawer/CartDrawerSkincareClean'));
const CartDrawerDefault = dynamic(() => import('./themes/cart-drawer/CartDrawerDefault'));
const CartDrawerFashionEditorial = dynamic(() => import('./themes/cart-drawer/CartDrawerFashionEditorial'));
const CartDrawerTechMinimal = dynamic(() => import('./themes/cart-drawer/CartDrawerTechMinimal'));
const CartDrawerSoftRounded = dynamic(() => import('./themes/cart-drawer/CartDrawerSoftRounded'));

export default function CartDrawer(props: any) {
  const params = useParams();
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
