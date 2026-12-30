'use client';

import dynamic from 'next/dynamic';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useCheckoutStore } from '@/components/store/CheckoutStoreProvider';
import StoreCustomerAuth from '@/components/store/StoreCustomerAuth';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';

import loading from './loading';
const CheckoutLoading = loading;
const CheckoutPageNeoBrutalism = dynamic(() => import('./themes/CheckoutPageNeoBrutalism'), { loading });
const CheckoutPageSkincareClean = dynamic(() => import('./themes/CheckoutPageSkincareClean'), { loading });
const CheckoutPageDefault = dynamic(() => import('./themes/CheckoutPageDefault'), { loading });
const CheckoutPageFashionEditorial = dynamic(() => import('./themes/CheckoutPageFashionEditorial'), { loading });
const CheckoutPageTechMinimal = dynamic(() => import('./themes/CheckoutPageTechMinimal'), { loading });

import { useParams } from 'next/navigation';
export default function CheckoutPageRouter() {
  const params = useParams<{ slug:string; locale:string }>();
  const slug = params.slug;
  const themeStyle = useResolvedThemeStyle(slug);

  // CHECKOUT_LOGIN_REQUIRED
  const customer = useCustomerAuthStore(s => s.customerInfo);
  const sessionReady = useCustomerAuthStore(s => s.sessionReady);
  const activeStoreId = useCustomerAuthStore(s => s.activeStoreId);
  const store = useCheckoutStore();
  const isKm = params.locale === 'km';

  if (!sessionReady) {
    return <CheckoutLoading />;
  }

  if (
    !customer?.token ||
    customer.role !== 'customer' ||
    !activeStoreId ||
    customer.storeId?.toLowerCase() !== activeStoreId
  ) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center px-4 py-10">
        <StoreCustomerAuth
          primaryColor={store?.branding?.primaryColor || '#F97316'}
          themeStyle={themeStyle}
          isKm={isKm}
        />
      </div>
    );
  }

  const checkoutKey = [slug, activeStoreId, customer._id, customer.merchantTelegramCustomer].join(':');
  switch (themeStyle) {
    case 'neo-brutalism':
      return <CheckoutPageNeoBrutalism key={checkoutKey} params={params} />;
    case 'skincare-clean':
      return <CheckoutPageSkincareClean key={checkoutKey} params={params} />;
    case 'soft-rounded':
    case 'default':
      return <CheckoutPageDefault key={checkoutKey} params={params} />;
    case 'tech-minimal':
      return <CheckoutPageTechMinimal key={checkoutKey} params={params} />;
    case 'fashion-editorial':
    default:
      return <CheckoutPageFashionEditorial key={checkoutKey} params={params} />;
  }
}
