'use client';

import StoreSidebarMenuNeoBrutalism from './themes/sidebar-menu/StoreSidebarMenuNeoBrutalism';
import StoreSidebarMenuSkincareClean from './themes/sidebar-menu/StoreSidebarMenuSkincareClean';
import StoreSidebarMenuDefault from './themes/sidebar-menu/StoreSidebarMenuDefault';
import StoreSidebarMenuFashionEditorial from './themes/sidebar-menu/StoreSidebarMenuFashionEditorial';
import StoreSidebarMenuTechMinimal from './themes/sidebar-menu/StoreSidebarMenuTechMinimal';
import StoreSidebarMenuSoftRounded from './themes/sidebar-menu/StoreSidebarMenuSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreSidebarMenu(props: any) {
  const themeStyle = useResolvedThemeStyle(props.slug, props.themeStyle || props.initialThemeStyle);

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreSidebarMenuSoftRounded {...props} />;
    case 'neo-brutalism':
      return <StoreSidebarMenuNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StoreSidebarMenuSkincareClean {...props} />;
    case 'default':
      return <StoreSidebarMenuDefault {...props} />;
    case 'tech-minimal':
      return <StoreSidebarMenuTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StoreSidebarMenuFashionEditorial {...props} />;
  }
}
