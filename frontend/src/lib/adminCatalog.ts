// Both screens search locally, so include every page without caching stale stock.
export async function loadAdminCatalog<T>(storeId: string, signal?: AbortSignal): Promise<T[]> {
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const products: T[] = [];
  let page = 1;
  while (true) {
    const res = await fetch(api + '/api/products/store/' + encodeURIComponent(storeId) +
      '?limit=1000&summary=1&page=' + page, { signal, cache: 'no-store' });
    if (!res.ok) throw new Error('Catalog unavailable');
    const data = await res.json();
    if (!Array.isArray(data.products)) throw new Error('Invalid product list');
    products.push(...data.products);
    if (!data.products.length || !(page < data.totalPages)) return products;
    page++;
  }
}
