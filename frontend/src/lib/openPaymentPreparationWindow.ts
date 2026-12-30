export function openPaymentPreparationWindow(locale: string, source?: 'store'): Window | null {
  const lang = locale === 'km' ? 'km' : 'en';
  if (source === 'store') {
    // Paint synchronously while the order request runs. No extra HTML fetch.
    let popup: Window | null = null;
    try {
      popup = window.open('about:blank', '_blank');
      if (!popup) return null;
      popup.opener = null;
      const doc = popup.document;
      doc.documentElement.lang = lang;
      doc.title = lang === 'km' ? 'កំពុងដំណើរការ...' : 'Processing...';
      const viewport = doc.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = 'width=device-width, initial-scale=1';
      const hint = doc.createElement('link');
      hint.rel = 'preconnect';
      hint.href = 'https://cutluy.com';
      doc.head.append(viewport, hint);
      doc.body.style.cssText = 'margin:0;display:grid;place-items:center;min-height:100vh;background:#fff;color:#252525;font:16px/1.8 system-ui,sans-serif';
      const panel = doc.createElement('main');
      panel.setAttribute('role', 'status');
      panel.style.cssText = 'text-align:center;padding:24px';
      const ring = doc.createElement('div');
      ring.style.cssText = 'margin:0 auto 22px;width:36px;height:36px;border-radius:50%;border:4px solid #ffedd5;border-top-color:#f97316';
      const heading = doc.createElement('strong');
      heading.style.fontSize = '21px';
      heading.textContent = doc.title;
      const note = doc.createElement('div');
      note.style.cssText = 'margin-top:8px;color:#666';
      note.textContent = lang === 'km' ? 'កំពុងរៀបចំកូដ QR សម្រាប់ការទូទាត់។ សូមរង់ចាំបន្តិច។' : 'Preparing your payment QR code. Please wait.';
      panel.append(ring, heading, note);
      doc.body.append(panel);
      if (!popup.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        ring.animate?.([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 850, iterations: Infinity });
      }
      return popup;
    } catch {
      // Preserve same-tab checkout when the browser restricts popups.
      try { popup?.close(); } catch { /* Browser restriction */ }
      return null;
    }
  }
  // Static HTML loads immediately without Next.js SSR or showing about:blank.
  const paymentWindow = window.open(`/payment-redirect-${lang}.html`, '_blank');
  paymentWindow?.focus();
  return paymentWindow;
}
