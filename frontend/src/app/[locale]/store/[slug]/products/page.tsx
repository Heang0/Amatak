import { getStoreCatalog } from '@/lib/server/publicStore';
import StorefrontView from '@/components/store/StorefrontView';
import { Metadata } from 'next';


export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const data = await getStoreCatalog(slug);
  if (!data) return { title: 'Products Not Found' };

  return {
    title: locale === 'km' ? 'ផលិតផលទាំងអស់' : 'All Products',
    description: locale === 'km'
      ? `ស្វែងរក និងជាវផលិតផលទាំងអស់ពីហាង ${data.store.name}។`
      : `Browse and shop all products from ${data.store.name}.`,
  };
}

export default async function StorefrontProducts({ params: route }: { params: Promise<{ locale: string; slug: string }> }) {
  const params = await route;
  const data = await getStoreCatalog(params.slug);
  
  if (!data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-gray-500 font-medium">Store data not found</p>
      </div>
    );
  }

  return (
    <StorefrontView 
      params={params} 
      viewMode="catalog"
      initialProducts={data.products}
      pages={data.pages}
      initialCategories={data.categories} 
      initialStore={data.store} 
    />
  );
}

