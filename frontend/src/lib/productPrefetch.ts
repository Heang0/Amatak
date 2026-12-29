const recent = new Map<string, number>();
const WINDOW_MS = 60_000;

export function avoidSpeculation() {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  return connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
}

// Share a per-tab budget across viewport, pointer and keyboard events.
export function prefetchProduct(
  router: { prefetch(href: string): void },
  href: string | null | undefined,
  intent = false,
) {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return;
  if (document.hidden || avoidSpeculation()) return;
  const now = Date.now();
  for (const [key, time] of recent) {
    if (now - time >= WINDOW_MS) recent.delete(key);
  }
  if (recent.has(href) || recent.size >= (intent ? 12 : 2)) return;
  recent.set(href, now);
  router.prefetch(href);
}
