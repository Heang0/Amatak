'use client';

import StoreFavoritesPageNeoBrutalism from './themes/StoreFavoritesPageNeoBrutalism';
import StoreFavoritesPageSkincareClean from './themes/StoreFavoritesPageSkincareClean';
import StoreFavoritesPageDefault from './themes/StoreFavoritesPageDefault';
import StoreFavoritesPageFashionEditorial from './themes/StoreFavoritesPageFashionEditorial';
import StoreFavoritesPageTechMinimal from './themes/StoreFavoritesPageTechMinimal';
import StoreFavoritesPageSoftRounded from './themes/StoreFavoritesPageSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

import { useParams } from 'next/navigation';
export default function StoreFavoritesPageRouter(props: any) {
  const params = useParams<{ slug:string; locale:string }>();
  const slug = params.slug;
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreFavoritesPageSoftRounded {...props} params={params} />;
    case 'neo-brutalism':
      return <StoreFavoritesPageNeoBrutalism {...props} params={params} />;
    case 'skincare-clean':
      return <StoreFavoritesPageSkincareClean {...props} params={params} />;
    case 'default':
      return <StoreFavoritesPageDefault {...props} params={params} />;
    case 'tech-minimal':
      return <StoreFavoritesPageTechMinimal {...props} params={params} />;
    case 'fashion-editorial':
    default:
      return <StoreFavoritesPageFashionEditorial {...props} params={params} />;
  }
}
