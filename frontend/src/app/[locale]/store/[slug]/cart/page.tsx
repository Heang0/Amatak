'use client';

import CartPageNeoBrutalism from './themes/CartPageNeoBrutalism';
import CartPageSkincareClean from './themes/CartPageSkincareClean';
import CartPageDefault from './themes/CartPageDefault';
import CartPageFashionEditorial from './themes/CartPageFashionEditorial';
import CartPageTechMinimal from './themes/CartPageTechMinimal';
import CartPageSoftRounded from './themes/CartPageSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

import { useParams } from 'next/navigation';
export default function CartPageRouter(props: any) {
  const params = useParams<{ slug:string; locale:string }>();
  const slug = params.slug;
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'soft-rounded':
      return <CartPageSoftRounded {...props} params={params} />;
    case 'neo-brutalism':
      return <CartPageNeoBrutalism {...props} params={params} />;
    case 'skincare-clean':
      return <CartPageSkincareClean {...props} params={params} />;
    case 'default':
      return <CartPageDefault {...props} params={params} />;
    case 'tech-minimal':
      return <CartPageTechMinimal {...props} params={params} />;
    case 'fashion-editorial':
    default:
      return <CartPageFashionEditorial {...props} params={params} />;
  }
}
