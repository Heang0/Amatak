import 'server-only';
import { cache } from 'react';

export const getPublicStore = cache(
  async (slug: string) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const response = await fetch(`${apiUrl}/api/stores/${slug}`, {
      next: { revalidate: 300 },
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
