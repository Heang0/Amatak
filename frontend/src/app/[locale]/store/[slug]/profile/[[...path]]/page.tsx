'use client';

import ProfilePageNeoBrutalism from './themes/ProfilePageNeoBrutalism';
import ProfilePageSkincareClean from './themes/ProfilePageSkincareClean';
import ProfilePageDefault from './themes/ProfilePageDefault';
import ProfilePageFashionEditorial from './themes/ProfilePageFashionEditorial';
import ProfilePageTechMinimal from './themes/ProfilePageTechMinimal';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreProfileRouter({ params }: { params: { slug: string; locale: string; path?: string[] } }) {
  const themeStyle = useResolvedThemeStyle(params.slug);

  switch (themeStyle) {
    case 'neo-brutalism':
      return <ProfilePageNeoBrutalism params={params} />;
    case 'skincare-clean':
      return <ProfilePageSkincareClean params={params} />;
    case 'soft-rounded':
    case 'default':
      return <ProfilePageDefault params={params} />;
    case 'tech-minimal':
      return <ProfilePageTechMinimal params={params} />;
    case 'fashion-editorial':
    default:
      return <ProfilePageFashionEditorial params={params} />;
  }
}
