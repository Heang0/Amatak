import { firstCatalogPage } from '@/lib/server/publicStore';

// Reuse the homepage's public, cached batch. Never fetch a caller-supplied URL.
export async function GET(_: Request, { params }: { params: Promise<{ storeId: string; id: string }> }) {
  const { storeId, id } = await params;
  const missing = () => new Response(null, { status: 404 });
  if (![storeId, id].every(value => /^[a-f0-9]{24}$/i.test(value))) return missing();
  const page = await firstCatalogPage(storeId);
  let item = page.products.find((product: { _id: string }) => product._id === id);
  if (!item) {
    // A new product may have pushed this one off page one since the HTML was served.
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    const response = await fetch(api + '/api/products/' + id, { next: { revalidate: 60 } });
    if (!response.ok) return missing();
    item = await response.json();
    if (item.storeId !== storeId || item._id !== id) return missing();
  }
  const match = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/]+=*)$/.exec(item.imageUrl);
  if (!match) return missing();
  return new Response(Buffer.from(match[2], 'base64'), { headers: {
    'Content-Type': 'image/' + match[1],
    'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
    'X-Content-Type-Options': 'nosniff',
  } });
}
