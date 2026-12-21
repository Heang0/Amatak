import StorefrontView from '@/components/store/StorefrontView';

export default async function PromotionsCategoryPage({ params: route }: { params: Promise<{ locale: string; slug: string; categorySlug: string }> }) {
  const params = await route;
  return <StorefrontView params={params} viewMode="promotions" categorySlug={params.categorySlug} />;
}
