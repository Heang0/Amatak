import StorefrontView from '@/components/store/StorefrontView';
import { getPublicStore, getPublicCategories } from '@/lib/server/publicStore';

async function getStoreData(slug: string) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  
  try {
    const store = await getPublicStore(slug);
    if (!store) return null;
    
    // 2. Fetch products and categories in parallel
    const [prodRes, categories] = await Promise.all([
      fetch(`${apiUrl}/api/products/store/${store._id}?limit=1000&summary=1`, { next: { revalidate: 60 } }),
      getPublicCategories(store._id),
    ]);
    
    const productsData = prodRes.ok ? await prodRes.json() : { products: [] };
    
    return {
      store,
      products: productsData.products || [],
      categories
    };
  } catch (err) {
    console.error('Failed to pre-fetch store data on server:', err);
    return null;
  }
}

export default async function StorefrontHome({ params: route }: { params: Promise<{ locale: string; slug: string }> }) {
  const params = await route;
  const data = await getStoreData(params.slug);
  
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
      initialCategories={data.categories} 
      initialStore={data.store} 
    />
  );
}

