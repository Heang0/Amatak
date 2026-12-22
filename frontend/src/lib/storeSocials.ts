export const storeSocials = [
  { key: 'facebookUrl', label: 'Facebook', domain: 'facebook.com', example: 'https://www.facebook.com/yourshop' },
  { key: 'tiktokUrl', label: 'TikTok', domain: 'tiktok.com', example: 'https://www.tiktok.com/@yourshop' },
] as const;

export function socialUrl(value: unknown, domain: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 512) return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.pathname === '/') return '';
    if (![domain, 'www.' + domain, 'm.' + domain].includes(url.hostname)) return '';
    return url.href;
  } catch {
    return '';
  }
}
