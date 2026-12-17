'use client';

import StorefrontViewNeoBrutalism from './themes/StorefrontViewNeoBrutalism';
import StorefrontViewSkincareClean from './themes/StorefrontViewSkincareClean';
import StorefrontViewDefault from './themes/StorefrontViewDefault';
import StorefrontViewFashionEditorial from './themes/StorefrontViewFashionEditorial';
import StorefrontViewTechMinimal from './themes/StorefrontViewTechMinimal';
import StorefrontViewSoftRounded from './themes/StorefrontViewSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StorefrontViewRouter(props: any) {
  const slug = props.params?.slug || props.slug || '';
  const initialTheme = props.initialStore?.branding?.themeStyle || props.themeStyle;
  const themeStyle = useResolvedThemeStyle(slug, initialTheme);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StorefrontViewSoftRounded {...props} />;
    case 'neo-brutalism':
      return <StorefrontViewNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StorefrontViewSkincareClean {...props} />;
    case 'default':
      return <StorefrontViewDefault {...props} />;
    case 'tech-minimal':
      return <StorefrontViewTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StorefrontViewFashionEditorial {...props} />;
  }
}
