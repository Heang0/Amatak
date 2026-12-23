const PENDING_CART_PREFIX = 'pendingCartQR:';
const LEGACY_KEY = 'pendingCartQR';

export function pendingCartKey(slug: string) {
  return `${PENDING_CART_PREFIX}${slug.trim().toLowerCase()}`;
}

export function clearLegacyPendingCart() {
  try {
    sessionStorage.removeItem(LEGACY_KEY);
  } catch { /* Storage disabled */ }
}

export function readPendingCart(slug: string) {
  try {
    clearLegacyPendingCart();
    const raw = sessionStorage.getItem(pendingCartKey(slug));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data && Date.now() - data.timestamp < 300000 && (!data.storeSlug || data.storeSlug === slug.toLowerCase())) {
      return data;
    }
  } catch {
    // Discard malformed data.
  }
  removePendingCart(slug);
  return null;
}

export function savePendingCart(slug: string, payment: object) {
  try {
    clearLegacyPendingCart();
    sessionStorage.setItem(
      pendingCartKey(slug),
      JSON.stringify({ ...payment, storeSlug: slug.toLowerCase(), timestamp: Date.now() })
    );
  } catch { /* Storage disabled */ }
}

export function removePendingCart(slug: string) {
  try {
    sessionStorage.removeItem(pendingCartKey(slug));
  } catch { /* Storage disabled */ }
}
