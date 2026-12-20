'use client';

import NearViewport from './NearViewport';

export function StoreDemo({ title, src }: { title: string; src: string }) {
  return (
    <NearViewport className="aspect-[9/17] w-full bg-slate-50">
      <iframe title={title} src={src} className="block h-full w-full border-0" />
    </NearViewport>
  );
}
