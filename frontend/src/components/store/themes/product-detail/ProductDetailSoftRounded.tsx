'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailSoftRounded(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="soft-rounded"
      heading="text-2xl md:text-3xl font-bold"
      frame="rounded-[20px] bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10"
      panel="rounded-[20px] border border-gray-200 dark:border-white/10 p-4 lg:p-6 shadow-sm"
    />
  );
}
