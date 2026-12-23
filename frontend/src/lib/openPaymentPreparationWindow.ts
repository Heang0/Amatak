export function openPaymentPreparationWindow(locale: string, source?: 'store'): Window | null {
  const localePath = encodeURIComponent(locale);
  const destination = source === 'store' ? 'about:blank' : `/${localePath}/payment/redirect`;
  const paymentWindow = window.open(destination, '_blank');
  paymentWindow?.focus();
  return paymentWindow;
}
