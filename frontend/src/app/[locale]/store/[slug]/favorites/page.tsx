'use client';

import StoreFavoritesPageNeoBrutalism from './themes/StoreFavoritesPageNeoBrutalism';
import StoreFavoritesPageSkincareClean from './themes/StoreFavoritesPageSkincareClean';
import StoreFavoritesPageDefault from './themes/StoreFavoritesPageDefault';
import StoreFavoritesPageFashionEditorial from './themes/StoreFavoritesPageFashionEditorial';
import StoreFavoritesPageTechMinimal from './themes/StoreFavoritesPageTechMinimal';
import StoreFavoritesPageSoftRounded from './themes/StoreFavoritesPageSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreFavoritesPageRouter(props: any) {
  const slug = props.params?.slug || props.slug || '';
  const themeStyle = useResolvedThemeStyle(slug);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreFavoritesPageSoftRounded {...props} />;
    case 'neo-brutalism':
      return <StoreFavoritesPageNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StoreFavoritesPageSkincareClean {...props} />;
    case 'default':
      return <StoreFavoritesPageDefault {...props} />;
    case 'tech-minimal':
      return <StoreFavoritesPageTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StoreFavoritesPageFashionEditorial {...props} />;
  }
}
