'use client';

import { useParams } from 'next/navigation';
import StoreCustomerAuthNeoBrutalism from './themes/customer-auth/StoreCustomerAuthNeoBrutalism';
import StoreCustomerAuthSkincareClean from './themes/customer-auth/StoreCustomerAuthSkincareClean';
import StoreCustomerAuthDefault from './themes/customer-auth/StoreCustomerAuthDefault';
import StoreCustomerAuthFashionEditorial from './themes/customer-auth/StoreCustomerAuthFashionEditorial';
import StoreCustomerAuthTechMinimal from './themes/customer-auth/StoreCustomerAuthTechMinimal';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreCustomerAuth(props: any) {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const resolvedThemeStyle = useResolvedThemeStyle(slug, props.themeStyle || props.initialThemeStyle);
  const themeStyle = slug === 'jebjob' ? 'skincare-clean' : resolvedThemeStyle;

  switch (themeStyle) {
    case 'soft-rounded':
      return <StoreCustomerAuthDefault {...props} themeStyle="soft-rounded" />;
    case 'neo-brutalism':
      return <StoreCustomerAuthNeoBrutalism {...props} />;
    case 'skincare-clean':
      return <StoreCustomerAuthSkincareClean {...props} />;
    case 'default':
      return <StoreCustomerAuthDefault {...props} />;
    case 'tech-minimal':
      return <StoreCustomerAuthTechMinimal {...props} />;
    case 'fashion-editorial':
    default:
      return <StoreCustomerAuthFashionEditorial {...props} />;
  }
}
