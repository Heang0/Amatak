'use client';

import StoreFavoritesPageNeoBrutalism from './themes/StoreFavoritesPageNeoBrutalism';
import StoreFavoritesPageSkincareClean from './themes/StoreFavoritesPageSkincareClean';
import StoreFavoritesPageDefault from './themes/StoreFavoritesPageDefault';
import StoreFavoritesPageFashionEditorial from './themes/StoreFavoritesPageFashionEditorial';
import StoreFavoritesPageTechMinimal from './themes/StoreFavoritesPageTechMinimal';
import StoreFavoritesPageSoftRounded from './themes/StoreFavoritesPageSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

import { useParams } from 'next/navigation';
export default function StoreFavoritesPageRouter() {
  const params = useParams<{ slug:string; locale:string }>();
  const slug = params.slug;
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreFavoritesPageSoftRounded params={params} />;
    case 'neo-brutalism':
      return <StoreFavoritesPageNeoBrutalism params={params} />;
    case 'skincare-clean':
      return <StoreFavoritesPageSkincareClean params={params} />;
    case 'default':
      return <StoreFavoritesPageDefault params={params} />;
    case 'tech-minimal':
      return <StoreFavoritesPageTechMinimal params={params} />;
    case 'fashion-editorial':
    default:
      return <StoreFavoritesPageFashionEditorial params={params} />;
  }
}
