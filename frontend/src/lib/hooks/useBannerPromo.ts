import { useEffect, useEffectEvent, useRef } from 'react';

export function bannerKey(storeId: string) {
  return 'bannerPromo:' + storeId;
}

// Submit the code through the same checkout validation as manual entry.
export function useBannerPromo(storeId: string | null, ready: boolean, apply: (code: string) => void) {
  const attempted = useRef<string | null>(null);
  const submit = useEffectEvent(apply);
  useEffect(() => {
    if (!storeId || !ready || attempted.current === storeId) return;
    attempted.current = storeId;
    try {
      const key = bannerKey(storeId);
      const code = sessionStorage.getItem(key);
      if (!code) return;
      sessionStorage.removeItem(key);
      submit(code);
    } catch {
      // Manual entry remains available when browser storage is disabled.
    }
  }, [storeId, ready]);
}
