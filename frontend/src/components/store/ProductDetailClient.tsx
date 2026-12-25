'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { getDiscountedPrice } from '@/lib/productPricing';
import AskAdminButton from './AskAdminButton';
import FreeDeliveryBanner from './FreeDeliveryBanner';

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
  const storeId = props.store?._id;
  const productId = props.product?._id;
  const categoryId = props.product?.category?._id ?? props.product?.category;
  const relatedKey = JSON.stringify([storeId, productId, categoryId]);

  const [related, setRelated] = useState<{
    key: string;
    products: any[];
  }>({ key: '', products: [] });

  useEffect(() => {
    if (!storeId || !productId || !categoryId) return;

    const controller = new AbortController();
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

    const query = new URLSearchParams({
      categoryId: String(categoryId),
      excludeId: String(productId),
      limit: '4',
      summary: '1',
      imageMode: 'url'
    });

    fetch(`${api}/api/products/store/${encodeURIComponent(storeId)}?${query}`, {
      signal: controller.signal
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data?.products)) {
          setRelated({ key: relatedKey, products: data.products });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [storeId, productId, categoryId, relatedKey]);

  const detailProps = {
    ...props,
    product,
    relatedProducts: related.key === relatedKey
      ? related.products
      : props.relatedProducts
  };
  const withBottomBanner = ['default', 'neo-brutalism', 'tech-minimal'].includes(themeStyle);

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
      {withBottomBanner && (
        <div className="px-3 sm:px-5 lg:px-6 pb-6">
          <FreeDeliveryBanner
            deliverySettings={props.store?.deliverySettings}
            locale={props.locale}
            primaryColor={props.store?.branding?.primaryColor || '#111111'}
            themeStyle={themeStyle}
          />
        </div>
      )}
      <AskAdminButton product={product} store={props.store} locale={props.locale} />
    </>
  );
}
