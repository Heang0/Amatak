export function openPaymentPreparationWindow(locale: string): Window | null {
  const localePath = encodeURIComponent(locale);
  return window.open(`/${localePath}/payment/redirect`, '_blank');
}
