// Existing platform pages take precedence over store names.
const reserved = new Set(['admin', 'superadmin', 'login', 'register', 'favorites', 'orders',
  'payment', 'store', 'api', 'en', 'km', '_next', '_vercel']);

export function storePath(value: string | string[]) {
  const slug = Array.isArray(value) ? value[0] : value;
  const prefix = reserved.has(slug) || !/^[a-zA-Z0-9_-]+$/.test(slug) ? '/store/' : '/';
  return prefix + encodeURIComponent(slug);
}

export function isStorePath(pathname: string | null, slug: string | string[]) {
  const path = pathname?.replace(/^\/(en|km)(?=\/)/, '') || '';
  const base = storePath(slug);
  return path.startsWith('/store/') || path === base || path.startsWith(base + '/');
}

// Match store navigation across custom domains, localized links and legacy store URLs.
export function storeNavPath(url: string, slug: string) {
  const path = url.split('?')[0].replace(/^\/(en|km)(?=\/|$)/, '').replace(/\/+$/, '');
  for (const base of [storePath(slug), '/store/' + encodeURIComponent(slug)]) {
    if (path === base || path.startsWith(base + '/')) return path.slice(base.length);
  }
  return path;
}

export function activeStoreSection(path: string) {
  const section = path.split('/')[1] || 'home';
  if (section === 'product') return 'products';
  if (section === 'category') return 'categories';
  return section;
}
