'use client';

import dynamic from 'next/dynamic';

import StoreTopNavFashionEditorial from './themes/top-nav/StoreTopNavFashionEditorial';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

const StoreTopNavNeoBrutalism = dynamic(() => import('./themes/top-nav/StoreTopNavNeoBrutalism'));
const StoreTopNavSkincareClean = dynamic(() => import('./themes/top-nav/StoreTopNavSkincareClean'));
const StoreTopNavDefault = dynamic(() => import('./themes/top-nav/StoreTopNavDefault'));
const StoreTopNavTechMinimal = dynamic(() => import('./themes/top-nav/StoreTopNavTechMinimal'));
const StoreTopNavSoftRounded = dynamic(() => import('./themes/top-nav/StoreTopNavSoftRounded'));

export default function StoreTopNav(props: any) {
  const themeStyle = useResolvedThemeStyle(props.slug, props.themeStyle || props.initialThemeStyle);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreTopNavSoftRounded {...props} />;
    case 'neo-brutalism':
      return <StoreTopNavNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StoreTopNavSkincareClean {...props} />;
    case 'default':
      return <StoreTopNavDefault {...props} />;
    case 'tech-minimal':
      return <StoreTopNavTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StoreTopNavFashionEditorial {...props} />;
  }
}
