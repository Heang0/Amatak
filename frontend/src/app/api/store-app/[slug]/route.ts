import { lookupPublicStore } from '@/lib/server/publicStore';
import { storePath } from '@/lib/storePath';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-zA-Z0-9_-]+$/.test(slug)) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const { store, status } = await lookupPublicStore(slug);
  if (!store) return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
  const url = new URL(request.url);
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'km';
  const host = url.hostname.toLowerCase();
  const dedicated = host === store.customDomain?.toLowerCase() ||
    ['localhost', 'amatak-kh.site', 'amatak.com'].some(root => host === slug + '.' + root);
  const path = dedicated ? '' : storePath(slug);
  const start = (lang === 'en' ? '/en' : '') + path || '/';
  const color = store.branding?.primaryColor;
  return Response.json({
    id: path || '/', name: store.name, short_name: store.name, lang,
    start_url: start, scope: dedicated ? '/' : start, display: 'standalone',
    background_color: '#ffffff',
    theme_color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#111111',
    icons: [192, 512].map(size => ({
      src: '/app-' + size + '.png', sizes: size + 'x' + size, type: 'image/png',
    })),
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=60, s-maxage=60, must-revalidate' } });
}
