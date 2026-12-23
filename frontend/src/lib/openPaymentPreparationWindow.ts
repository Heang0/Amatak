export function openPaymentPreparationWindow(locale: string, source?: 'store'): Window | null {
  const lang = locale === 'km' ? 'km' : 'en';
  const query = source === 'store' ? '?source=store' : '';
  // Static HTML loads immediately without Next.js SSR or showing about:blank.
  const paymentWindow = window.open(`/payment-redirect-${lang}.html${query}`, '_blank');
  paymentWindow?.focus();
  return paymentWindow;
}
