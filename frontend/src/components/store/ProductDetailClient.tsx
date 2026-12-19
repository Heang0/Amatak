'use client';

import dynamic from 'next/dynamic';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';
import AskAdminButton from './AskAdminButton';

const themeLoading = () => <div className="min-h-[70vh] animate-pulse bg-gray-100 dark:bg-white/[0.04]" />;

const ProductDetailFashion = dynamic(() => import('./themes/product-detail/ProductDetailFashion'), { loading: themeLoading });
const ProductDetailSkincare = dynamic(() => import('./themes/product-detail/ProductDetailSkincare'), { loading: themeLoading });
const ProductDetailNeoBrutalism = dynamic(() => import('./themes/product-detail/ProductDetailNeoBrutalism'), { loading: themeLoading });
const ProductDetailDefault = dynamic(() => import('./themes/product-detail/ProductDetailDefault'), { loading: themeLoading });
const ProductDetailTech = dynamic(() => import('./themes/product-detail/ProductDetailTech'), { loading: themeLoading });
const ProductDetailSoftRounded = dynamic(() => import('./themes/product-detail/ProductDetailSoftRounded'), { loading: themeLoading });

interface ProductDetailClientProps {
  product: any;
  store: any;
  relatedProducts: any[];
  locale: string;
  slug: string;
}

export default function ProductDetailClient(props: ProductDetailClientProps) {
  const themeStyle = useResolvedThemeStyle(props.slug, props.store?.branding?.themeStyle);
  const discountPercentage = Math.min(100, Math.max(0, Number(props.product?.discountPercentage) || 0));
  const originalPrice = Number(props.product?.price ?? 0);
  const product = discountPercentage > 0
    ? {
        ...props.product,
        originalPrice,
        price: getDiscountedPrice(originalPrice, discountPercentage),
      }
    : props.product;
  const detailProps = { ...props, product };

  let detail;
  switch (themeStyle) {
    case 'soft-rounded':
      detail = <ProductDetailSoftRounded {...detailProps} />;
      break;
    case 'neo-brutalism':
      detail = <ProductDetailNeoBrutalism {...detailProps} />;
      break;
    case 'skincare-clean':
      detail = <ProductDetailSkincare {...detailProps} />;
      break;
    case 'default':
      detail = <ProductDetailDefault {...detailProps} />;
      break;
    case 'tech-minimal':
      detail = <ProductDetailTech {...detailProps} />;
      break;
    case 'fashion-editorial':
    default:
      detail = <ProductDetailFashion {...detailProps} />;
      break;
  }

  return (
    <>
      {detail}
      <AskAdminButton product={product} store={props.store} locale={props.locale} />
    </>
  );
}
