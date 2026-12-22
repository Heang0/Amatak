export interface CheckoutStore {
  _id: string;
  name: string;
  deliverySettings?: { standardDeliveryFee?: number; isFreeDeliveryEnabled?: boolean; freeDeliveryThreshold?: number };
  plan?: { planId?: { price?: number } };
}

// Share only public store settings between the cart and checkout, never a payment or customer.
let pending: { slug: string; expires: number; request: Promise<CheckoutStore> } | undefined;

export function loadCheckoutStore(slug: string) {
  if (pending?.slug === slug && pending.expires > Date.now()) return pending.request;
  const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const request = fetch(api + '/api/stores/' + encodeURIComponent(slug), {
    signal: AbortSignal.timeout(10000), cache: 'no-store',
  }).then(async response => {
    if (!response.ok) throw new Error('Store unavailable');
    const { _id, name, deliverySettings, plan } = await response.json();
    if (!_id) throw new Error('Missing store ID');
    return { _id, name, deliverySettings, plan };
  });
  pending = { slug, expires: Date.now() + 15000, request };
  request.catch(() => { if (pending?.request === request) pending = undefined; });
  return request;
}

export function prepareSkincareCheckout(slug: string) {
  void loadCheckoutStore(slug);
  void import('@/app/[locale]/store/[slug]/checkout/themes/CheckoutPageSkincareClean').catch(() => {
    // Navigation still loads the page normally if speculative loading fails.
  });
}
