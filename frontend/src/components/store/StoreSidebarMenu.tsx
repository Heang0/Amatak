'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

const StoreSidebarMenuNeoBrutalism = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuNeoBrutalism'));
const StoreSidebarMenuSkincareClean = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuSkincareClean'));
const StoreSidebarMenuDefault = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuDefault'));
const StoreSidebarMenuFashionEditorial = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuFashionEditorial'));
const StoreSidebarMenuTechMinimal = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuTechMinimal'));
const StoreSidebarMenuSoftRounded = dynamic(() => import('./themes/sidebar-menu/StoreSidebarMenuSoftRounded'));

export default function StoreSidebarMenu(props: any) {
  const themeStyle = useResolvedThemeStyle(props.slug, props.themeStyle || props.initialThemeStyle);

  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (props.isOpen) setOpened(true);
  }, [props.isOpen]);
  if (!opened && !props.isOpen) return null;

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
