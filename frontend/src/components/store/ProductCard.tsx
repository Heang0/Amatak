'use client';

import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import ProductCardNeoBrutalism from './themes/product-card/ProductCardNeoBrutalism';
import ProductCardSkincareClean from './themes/product-card/ProductCardSkincareClean';
import ProductCardDefault from './themes/product-card/ProductCardDefault';
import ProductCardFashionEditorial from './themes/product-card/ProductCardFashionEditorial';
import ProductCardTechMinimal from './themes/product-card/ProductCardTechMinimal';
import ProductCardSoftRounded from './themes/product-card/ProductCardSoftRounded';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';

const preloadedThemes = new Set<string>();

function preloadDetailTheme(theme: string) {
  if (preloadedThemes.has(theme)) return;
  preloadedThemes.add(theme);

  const load = () => {
    switch (theme) {
      case 'soft-rounded':
        return import('./themes/product-detail/ProductDetailSoftRounded');
      case 'neo-brutalism':
        return import('./themes/product-detail/ProductDetailNeoBrutalism');
      case 'skincare-clean':
        return import('./themes/product-detail/ProductDetailSkincare');
      case 'default':
        return import('./themes/product-detail/ProductDetailDefault');
      case 'tech-minimal':
        return import('./themes/product-detail/ProductDetailTech');
      default:
        return import('./themes/product-detail/ProductDetailFashion');
    }
  };

  void load().catch(() => preloadedThemes.delete(theme));
}

export default function ProductCard(props: any) {
  const params = useParams();
  const slug = typeof params?.slug === 'string' ? params.slug : undefined;
  const themeStyle = useResolvedThemeStyle(slug, props.themeStyle);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      preloadDetailTheme(themeStyle);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [themeStyle]);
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

  return <div className="relative min-w-0 [container-type:inline-size]">{card}</div>;
}
