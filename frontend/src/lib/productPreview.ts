import { getOptimizedImageUrl } from './optimizedImageUrl';

type Preview = {
  store: string;
  locale: string;
  key: string;
  title: string;
  price: string;
  image: string;
  expires: number;
};

// Only the most recent tap, local to this tab. Never used for cart or checkout.
let current: Preview | undefined;

export function rememberProduct(
  store: string, locale: string, link: HTMLAnchorElement,
  product: { slug?: string; _id?: string; title?: string; titleKm?: string;
    imageUrl?: string; price?: number | string },
) {
  current = undefined;
  if (!store || link.origin !== location.origin) return;
  const path = link.pathname.replace(/\/$/, '');
  const match = /\/product\/([^/]+)$/.exec(path);
  if (!match) return;
  let key: string;
  try { key = decodeURIComponent(match[1]); } catch { return; }
  if (key !== product.slug && key !== product._id) return;
  const title = locale === 'km' && product.titleKm ? product.titleKm : product.title;
  if (!title) return;
  const amount = Number(product.price);
  current = {
    store, locale, key, title,
    price: product.price != null && product.price !== '' && Number.isFinite(amount)
      ? '$' + amount.toFixed(2) : '',
    image: getOptimizedImageUrl(product.imageUrl, 600),
    expires: Date.now() + 10000,
  };
}

export function previewFor(store: string, locale: string, key: string) {
  return current && current.store === store && current.locale === locale &&
    current.key === key && current.expires > Date.now() ? current : null;
}
