export const catalogBatch = 12;

export function catalogUrl(storeId: string, page: number, discounted = false) {
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  return api + '/api/products/store/' + encodeURIComponent(storeId) +
    '?limit=' + catalogBatch + '&summary=1&imageMode=url&page=' + page + (discounted ? '&discounted=1' : '');
}

// Favorites may span merchants. Only return items from this store's public catalog.
export async function loadFavoriteProducts(storeId: string, ids: ReadonlySet<string>, signal: AbortSignal) {
  const pending = new Set(ids);
  const matches = [];
  for (let page = 1; pending.size; page++) {
    const res = await fetch(catalogUrl(storeId, page), { signal });
    if (!res.ok) throw new Error('Favorites unavailable');
    const data = await res.json();
    for (const product of data.products) {
      if (pending.delete(product._id)) matches.push(product);
    }
    if (!data.products.length || !Number.isInteger(data.totalPages) || page >= data.totalPages) break;
  }
  return matches;
}
