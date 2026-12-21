'use client';

import { use } from 'react';
import StorefrontView from '@/components/store/StorefrontView';

export default function StorefrontCategories({ params: route }: { params: Promise<{ locale: string; slug: string }> }) {
  const params = use(route);
  return <StorefrontView params={params} viewMode="categories" />;
}
