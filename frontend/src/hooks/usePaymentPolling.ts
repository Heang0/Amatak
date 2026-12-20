import { useCallback, useEffect, useRef } from 'react';

// Each payment owns its timers and its request. Late replies from a closed
// checkout must not change a subsequent checkout or print another receipt.
export function usePaymentPolling() {
  const stop = useRef<(() => void) | null>(null);
  const clearPolling = useCallback(() => {
    stop.current?.();
    stop.current = null;
  }, []);
  useEffect(() => clearPolling, [clearPolling]);

  function startPolling(orderId: string, md5: string, timeout: number,
    onPaid: () => void, onFailure: () => void) {
    clearPolling();
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    const interval = setInterval(async () => {
      if (busy || signal.aborted) return;
      busy = true;
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const res = await fetch(base + '/api/orders/' + encodeURIComponent(orderId) + '/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ md5 }), signal,
        });
        if (!res.ok) return;
        const { status } = await res.json();
        if (signal.aborted || (status !== 'PAID' && status !== 'FAILED')) return;
        clearPolling();
        if (status === 'PAID') onPaid();
        else onFailure();
      } catch (error) {
        if (!signal.aborted) console.error('Payment verification failed', error);
      } finally {
        busy = false;
      }
    }, 3000);
    const expiry = setTimeout(() => {
      clearPolling();
      onFailure();
    }, timeout);
    stop.current = () => {
      clearTimeout(expiry);
      clearInterval(interval);
      controller.abort();
    };
  }

  return { startPolling, clearPolling };
}
