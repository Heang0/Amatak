import 'server-only';
import { cache } from 'react';
import { catalogUrl } from '@/lib/storeCatalog';

export const getPublicStore = cache(
  async (slug: string) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const response = await fetch(`${apiUrl}/api/stores/${slug}`, {
      next: { revalidate: 300, tags: [`public-store:${slug}`] },
    });

    if (!response.ok) return null;
    return response.json();
  }
);

// Share the same request between navigation and the storefront without caching errors.
export const getPublicCategories = cache(async (id: string) => {
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  try {
    const response = await fetch(api + '/api/categories/store/' + encodeURIComponent(id), {
      next: { revalidate: 60 },
    });
    const categories = response.ok ? await response.json() : [];
    return Array.isArray(categories) ? categories : [];
  } catch {
    return [];
  }
});

export async function firstCatalogPage(storeId: string, discounted = false) {
  const response = await fetch(catalogUrl(storeId, 1, discounted), { next: { revalidate: 60 } });
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json();
}

export const getStoreCatalog = cache(async (slug: string, discounted = false) => {
  const store = await getPublicStore(slug);
  if (!store) return null;
  const [first, categories] = await Promise.all([
    firstCatalogPage(store._id, discounted).catch(() => null),
    getPublicCategories(store._id),
  ]);
  return { store, categories, products: first?.products ?? [], pages: first?.totalPages ?? -1 };
});
