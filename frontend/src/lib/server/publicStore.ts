import 'server-only';
import { unstable_cache } from 'next/cache';

export const getPublicStore = unstable_cache(
  async (slug: string) => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const response = await fetch(`${apiUrl}/api/stores/${slug}`, {
      next: { revalidate: 300 },
    });

    if (!response.ok) return null;
    return response.json();
  },
  ['public-store'],
  { revalidate: 300 }
);
