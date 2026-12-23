import { getStoreCatalog } from '@/lib/server/publicStore';
import StorefrontView from '@/components/store/StorefrontView';
import { getStoreBannerUrls } from '@/lib/storeBanners';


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

  // Keep the first visible pair inline, but don't serialize every other packshot
  // into both the server HTML and the React payload for each collection.
  const products = data.products;
  const promoted = products.filter((p: any) => Number(p.discountPercentage) > 0);
  const popular = products.filter((p: any) => p.isBestSeller);
  const firstRow = new Set((promoted.length ? promoted : popular.length ? popular : products).slice(0, 2));
  if (!getStoreBannerUrls(data.store.branding).length && products[0]) firstRow.add(products[0]);
  const cards = data.store.branding?.themeStyle === 'skincare-clean'
    ? products.map((p: any) => !firstRow.has(p) && /^data:image\/(webp|jpeg|png);base64,/.test(p.imageUrl)
      ? { ...p, imageUrl: `/api/store-image/${data.store._id}/${p._id}` }
      : p)
    : products;
  return (
    <StorefrontView 
      params={params} 
      initialProducts={cards}
      pages={data.pages}
      initialCategories={data.categories} 
      initialStore={data.store} 
    />
  );
}

