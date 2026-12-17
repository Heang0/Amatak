'use client';

import ProductDetailFashion from './themes/product-detail/ProductDetailFashion';
import ProductDetailSkincare from './themes/product-detail/ProductDetailSkincare';
import ProductDetailNeoBrutalism from './themes/product-detail/ProductDetailNeoBrutalism';
import ProductDetailDefault from './themes/product-detail/ProductDetailDefault';
import ProductDetailTech from './themes/product-detail/ProductDetailTech';
import ProductDetailSoftRounded from './themes/product-detail/ProductDetailSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';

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

  switch (themeStyle) {
    case 'soft-rounded':
      return <ProductDetailSoftRounded {...detailProps} />;
    case 'neo-brutalism':
      return <ProductDetailNeoBrutalism {...detailProps} />;
    case 'skincare-clean':
      return <ProductDetailSkincare {...detailProps} />;
    case 'default':
      return <ProductDetailDefault {...detailProps} />;
    case 'tech-minimal':
      return <ProductDetailTech {...detailProps} />;
    case 'fashion-editorial':
    default:
      return <ProductDetailFashion {...detailProps} />;
  }
}
