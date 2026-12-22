'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailSkincare(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="skincare-clean"
      heading="text-xl md:text-2xl font-semibold text-pretty"
      frame="rounded-sm border border-gray-200 dark:border-white/10 shadow-sm"
      panel="skin-product-info [overflow-wrap:anywhere] md:pt-1"
    />
  );
}
