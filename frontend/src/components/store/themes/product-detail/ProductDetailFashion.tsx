'use client';

import ProductDetailView, { type DetailProps } from './ProductDetailView';

export default function ProductDetailFashion(props: DetailProps) {
  return (
    <ProductDetailView
      key={props.product._id}
      {...props}
      themeStyle="fashion-editorial"
      heading="text-xl md:text-3xl font-normal tracking-normal"
      frame="rounded-none bg-stone-100 dark:bg-stone-900"
      panel="md:pt-6 border-b border-neutral-200 dark:border-neutral-800 pb-8"
    />
  );
}
