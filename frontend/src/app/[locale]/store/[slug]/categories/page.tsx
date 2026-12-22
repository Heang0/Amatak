import { getStoreCatalog } from '@/lib/server/publicStore';
import StorefrontView from '@/components/store/StorefrontView';
import { notFound } from 'next/navigation';

export default async function Page({ params: route }: { params: Promise<{ locale: string; slug: string }> }) {
  const params = await route;
  const data = await getStoreCatalog(params.slug);
  if (!data) notFound();
  return <StorefrontView params={params} viewMode="categories"
    initialStore={data.store} initialProducts={data.products} initialCategories={data.categories} pages={data.pages} />;
}
