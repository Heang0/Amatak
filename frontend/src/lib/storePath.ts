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
