import { getStoreCatalog } from '@/lib/server/publicStore';
import StorefrontView from '@/components/store/StorefrontView';


export default async function StorefrontHome({ params: route }: { params: Promise<{ locale: string; slug: string }> }) {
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
      initialProducts={data.products}
      pages={data.pages}
      initialCategories={data.categories} 
      initialStore={data.store} 
    />
  );
}

