import type { MetadataRoute } from 'next';

const siteUrl = (process.env.NEXT_PUBLIC_BASE_URL || 'https://amatak-kh.site').replace(/\/$/, '');
const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/en`, changeFrequency: 'weekly', priority: 0.9 },
  ];

  try {
    const response = await fetch(`${apiUrl}/api/stores/seo/sitemap`, { next: { revalidate: 3600 } });
    if (!response.ok) return entries;
    const data = await response.json();
    for (const locale of ['en', 'km']) {
      const localePrefix = locale === 'km' ? '' : `/${locale}`;
      for (const store of data.stores || []) {
        entries.push({
          url: `${siteUrl}${localePrefix}/store/${encodeURIComponent(store.slug)}`,
          lastModified: store.updatedAt ? new Date(store.updatedAt) : undefined,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }
      for (const category of data.categories || []) {
        entries.push({
          url: `${siteUrl}${localePrefix}/store/${encodeURIComponent(category.storeSlug)}/category/${encodeURIComponent(category.slug)}`,
          lastModified: category.updatedAt ? new Date(category.updatedAt) : undefined,
          changeFrequency: 'weekly',
          priority: 0.6,
        });
      }
      for (const product of data.products || []) {
        entries.push({
          url: `${siteUrl}${localePrefix}/store/${encodeURIComponent(product.storeSlug)}/product/${encodeURIComponent(product.slug)}`,
          lastModified: product.updatedAt ? new Date(product.updatedAt) : undefined,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }
  } catch {
    // Keep the core platform URLs available if the API or database is temporarily unavailable.
  }
  return entries;
}
