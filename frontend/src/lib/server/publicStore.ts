import "server-only";
import { cache } from "react";
import { catalogUrl } from "@/lib/storeCatalog";

const apiUrl = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

export const getPublicStore = cache(async (slug: string) => {
  try {
    const response = await fetch(
      `${apiUrl}/api/stores/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(20000),
      },
    );

    if (!response.ok) {
      console.error("[PublicStore] Failed:", slug, response.status);
      return null;
    }

    const store = await response.json();

    if (!store?._id) {
      console.error("[PublicStore] Missing store ID:", slug);
      return null;
    }

    return store;
  } catch (error) {
    console.error("[PublicStore] Error:", slug, error);
    return null;
  }
});

export const getPublicCategories = cache(async (id: string) => {
  try {
    const response = await fetch(
      `${apiUrl}/api/categories/store/${encodeURIComponent(id)}`,
      {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(20000),
      },
    );

    const categories = response.ok ? await response.json() : [];
    return Array.isArray(categories) ? categories : [];
  } catch {
    return [];
  }
});

export async function firstCatalogPage(storeId: string, discounted = false) {
  const url = new URL(catalogUrl(storeId, 1, discounted));
  const internalUrl = `${apiUrl}${url.pathname}${url.search}`;

  const response = await fetch(internalUrl, {
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error("Catalog unavailable");
  }

  return response.json();
}

export const getStoreCatalog = cache(
  async (slug: string, discounted = false) => {
    const store = await getPublicStore(slug);

    if (!store) return null;

    const [first, categories] = await Promise.all([
      firstCatalogPage(store._id, discounted).catch(() => null),
      getPublicCategories(store._id),
    ]);

    return {
      store,
      categories,
      products: first?.products ?? [],
      pages: first?.totalPages ?? -1,
    };
  },
);
