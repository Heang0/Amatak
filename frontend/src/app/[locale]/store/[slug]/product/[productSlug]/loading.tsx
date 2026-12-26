'use client';

import { useParams } from 'next/navigation';
import { previewFor } from '@/lib/productPreview';

export default function ProductLoading() {
  const params = useParams<{ slug: string; locale: string; productSlug: string }>();
  const preview = params && previewFor(params.slug, params.locale, params.productSlug);
  if (preview) {
    return (
      <div aria-busy="true" className="mx-auto min-h-[70vh] w-full px-3 py-4">
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
          <div className="aspect-square overflow-hidden rounded-2xl bg-black/5">
            {preview.image && (
              <img src={preview.image} alt={preview.title} decoding="async"
                className="size-full object-contain" />
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <h1 className="break-words text-xl font-semibold">{preview.title}</h1>
            {preview.price && <p className="text-lg font-semibold">{preview.price}</p>}
            <div role="status" className="text-sm opacity-70">
              {preview.locale === 'km' ? 'កំពុងផ្ទុកព័ត៌មានផលិតផល…' : 'Loading product details…'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] w-full max-w-none mx-auto px-3 py-8 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 aspect-square bg-gray-200 dark:bg-white/10 rounded-3xl" />
        <div className="lg:col-span-6 space-y-5">
          <div className="h-9 w-3/4 bg-gray-200 dark:bg-white/10 rounded" />
          <div className="h-7 w-1/3 bg-gray-200 dark:bg-white/10 rounded" />
          <div className="h-14 w-full bg-gray-200 dark:bg-white/10 rounded-2xl" />
          <div className="h-14 w-full bg-gray-200 dark:bg-white/10 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
