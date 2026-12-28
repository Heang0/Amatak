'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailSoftRounded(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="soft-rounded"
      heading="text-xl sm:text-2xl font-bold leading-relaxed text-pretty break-words"
      frame="rounded-[22px] border border-gray-100 dark:border-white/10 bg-white dark:bg-[#14171F] shadow-sm"
      panel="p-0"
    />
  );
}
