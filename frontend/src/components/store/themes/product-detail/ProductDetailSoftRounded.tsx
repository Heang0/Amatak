'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailSoftRounded(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="soft-rounded"
      heading="text-xl sm:text-2xl font-bold tracking-tight text-pretty"
      frame="rounded-[28px] border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#14171F] shadow-sm"
      panel="p-0"
    />
  );
}
