export function isTelegramCheckout(): boolean {
  if (typeof window === 'undefined') return false;
  if ((window.Telegram?.WebApp as { initData?: string } | undefined)?.initData || /[#?&]tgWebApp(?:Data|Platform|Version|StartParam)=/.test(window.location.hash + window.location.search)) return true;
  try { return sessionStorage.getItem('amatak-telegram') === '1'; } catch { return false; }
}

export function openTelegramCheckout(url: string): void {
  if (!/^https:\/\//i.test(url)) return;
  const webApp = window.Telegram?.WebApp;
  if (webApp?.openLink) {
    try { webApp.openLink(url); return; } catch { /* Fall back to a browser tab. */ }
  }
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.click();
}

export function getTelegramOrderContact(): string | undefined {
  if (typeof window === 'undefined') return undefined;

  const initData = window.Telegram?.WebApp?.initData;

  if (!initData || initData.length > 8192) return undefined;

  const bytes = new TextEncoder().encode(initData);

  return btoa(Array.from(bytes, byte =>
    String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
