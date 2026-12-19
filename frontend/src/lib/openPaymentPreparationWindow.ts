export function openPaymentPreparationWindow(locale: string, source?: 'store'): Window | null {
  const localePath = encodeURIComponent(locale);
  return window.open(`/${localePath}/payment/redirect${source === 'store' ? '?source=store' : ''}`, '_blank');
}
