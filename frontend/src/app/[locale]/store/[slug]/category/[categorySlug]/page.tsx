import { getStoreCatalog } from '@/lib/server/publicStore';
import StorefrontView from '@/components/store/StorefrontView';
import { Metadata } from 'next';


export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string; categorySlug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug, categorySlug, locale } = await params;
  const data = await getStoreCatalog(slug);
  if (!data) return { title: 'Category Not Found' };

  const category = data.categories.find((c: any) => c.slug === categorySlug);
  if (!category) return { title: 'Category Not Found' };

  const name = locale === 'km' && category.nameKm ? category.nameKm : category.name;
  return {
    title: name,
    description: locale === 'km'
      ? `ទិញទំនិញតាមប្រភេទ ${name} នៅហាង ${data.store.name}។`
      : `Shop by category ${name} at ${data.store.name}.`,
  };
}

export default async function CategoryPage({ params: route }: { params: Promise<{ locale: string; slug: string; categorySlug: string }> }) {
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
      categorySlug={params.categorySlug}
      initialProducts={data.products}
      pages={data.pages}
      initialCategories={data.categories} 
      initialStore={data.store} 
    />
  );
}

