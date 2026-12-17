'use client';

import { useParams } from 'next/navigation';
import ProductCardNeoBrutalism from './themes/product-card/ProductCardNeoBrutalism';
import ProductCardSkincareClean from './themes/product-card/ProductCardSkincareClean';
import ProductCardDefault from './themes/product-card/ProductCardDefault';
import ProductCardFashionEditorial from './themes/product-card/ProductCardFashionEditorial';
import ProductCardTechMinimal from './themes/product-card/ProductCardTechMinimal';
import ProductCardSoftRounded from './themes/product-card/ProductCardSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';

export default function ProductCard(props: any) {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const themeStyle = useResolvedThemeStyle(slug, props.themeStyle);
  const discountPercentage = Math.min(100, Math.max(0, Number(props.product?.discountPercentage) || 0));
  const originalPrice = Number(props.product?.price ?? 0);
  const cardProps = discountPercentage > 0
    ? {
        ...props,
        product: {
          ...props.product,
          originalPrice,
          price: getDiscountedPrice(originalPrice, discountPercentage),
        },
      }
    : props;

  const card = (() => {
    switch (themeStyle) {
      case 'soft-rounded':
        return <ProductCardSoftRounded {...cardProps} />;
      case 'neo-brutalism':
        return <ProductCardNeoBrutalism {...cardProps} />;
      case 'skincare-clean':
        return <ProductCardSkincareClean {...cardProps} />;
      case 'default':
        return <ProductCardDefault {...cardProps} />;
      case 'tech-minimal':
        return <ProductCardTechMinimal {...cardProps} />;
      case 'fashion-editorial':
      default:
        return <ProductCardFashionEditorial {...cardProps} />;
    }
  })();

  return (
    <div className="relative">
      {discountPercentage > 0 && (
        <span className="absolute bottom-2 left-2 z-20 bg-red-600 px-2 py-1 text-[10px] font-bold text-white">
          {params?.locale === 'km' ? `បញ្ចុះ ${discountPercentage}%` : `${discountPercentage}% OFF`}
        </span>
      )}
      {card}
    </div>
  );
}
