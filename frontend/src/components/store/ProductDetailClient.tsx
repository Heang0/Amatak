'use client';

import ProductDetailFashion from './themes/product-detail/ProductDetailFashion';
import ProductDetailSkincare from './themes/product-detail/ProductDetailSkincare';
import ProductDetailNeoBrutalism from './themes/product-detail/ProductDetailNeoBrutalism';
import ProductDetailDefault from './themes/product-detail/ProductDetailDefault';
import ProductDetailTech from './themes/product-detail/ProductDetailTech';
import ProductDetailSoftRounded from './themes/product-detail/ProductDetailSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';
import AskAdminButton from './AskAdminButton';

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
