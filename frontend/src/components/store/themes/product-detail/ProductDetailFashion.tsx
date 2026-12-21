'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailFashion(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="fashion-editorial"
      heading="text-xl md:text-2xl font-bold uppercase tracking-wide"
      frame="rounded-none bg-stone-100 dark:bg-stone-900"
      panel="md:pt-2 border-b border-gray-200 dark:border-white/10 pb-5"
    />
  );
}
