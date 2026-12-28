export const catalogBatch = 12;

export function homepageArrivals<T extends { createdAt?: unknown }>(products: T[]) {
  return [...products].sort((a, b) =>
    (Date.parse(String(b.createdAt)) || 0) - (Date.parse(String(a.createdAt)) || 0)
  ).slice(0, 12);
}

export function catalogUrl(storeId: string, page: number, discounted = false) {
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  return api + '/api/products/store/' + encodeURIComponent(storeId) +
    '?limit=' + catalogBatch + '&summary=1&imageMode=url&page=' + page + (discounted ? '&discounted=1' : '');
}

// Favorites may span merchants. Only return items from this store's public catalog.
export async function loadFavoriteProducts(
  storeId: string,
  ids: ReadonlySet<string>,
  signal: AbortSignal
) {
  const requested = [...new Set(
    [...ids]
      .filter(id => /^[a-f0-9]{24}$/i.test(id))
      .map(id => id.toLowerCase())
  )];

  const matches = [];
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  for (let i = 0; i < requested.length; i += 50) {
    signal.throwIfAborted();

    const batch = requested.slice(i, i + 50);
    const query = new URLSearchParams({
      ids: batch.join(','),
      limit: String(batch.length),
      summary: '1',
      imageMode: 'url',
    });

    const response = await fetch(
      api + '/api/products/store/' +
      encodeURIComponent(storeId) + '?' + query.toString(),
      { signal }
    );

    if (!response.ok) {
      throw new Error('Favorites unavailable');
    }

    const data = await response.json();

    if (!Array.isArray(data.products)) {
      throw new Error('Invalid favorites response');
    }

    const allowed = new Set(batch);

    for (const product of data.products) {
      if (allowed.has(product._id)) {
        matches.push(product);
      }
    }
  }

  return matches;
}
