'use client';

import TelegramIcon from '@/components/ui/TelegramIcon';
import { useEffect, useState } from 'react';

const endpoint = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/superadmin/purchase-alerts';

export function PurchaseAlerts({ token }: { token?: string }) {
  const [ending, setEnding] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function request(action: 'status' | 'connect' | 'confirm' | 'disconnect') {
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const method = action === 'status' ? 'GET' : action === 'disconnect' ? 'DELETE' : 'POST';
      const res = await fetch(endpoint, {
        method, cache: 'no-store',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({ action, code }) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Unable to update Telegram alerts.');
      if (action === 'connect') setUrl(data.url);
      else {
        setEnding(data.ending);
        setUrl('');
      }
      setCode('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { if (token) void request('status'); }, [token]);

  return (
    <section className="border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#13161F]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-bold"><TelegramIcon /> Telegram purchase alerts</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400" role="status">
            {ending ? 'Connected to private chat ending in ' + ending : 'Get a private message for every paid subscription and renewal.'}
          </p>
        </div>
        {ending ? (
          <button disabled={busy} className="text-sm font-semibold text-red-500 rounded-xl" onClick={() => {
            if (confirm('Stop Telegram purchase alerts for this account?')) void request('disconnect');
          }}>Disconnect</button>
        ) : (
          <button disabled={busy || !token} className="bg-sky-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 rounded-xl"
            onClick={() => request('connect')}>{url ? 'New link' : 'Connect Telegram'}</button>
        )}
      </div>
      {url && <form className="mt-5 space-y-3 border-t pt-4 dark:border-white/10" onSubmit={e => { e.preventDefault(); void request('confirm'); }}>
        <p className="text-sm">1. <a className="font-semibold text-sky-600 underline" href={url} target="_blank" rel="noopener noreferrer">Open Telegram</a> and tap Start in your private chat. The link expires in five minutes.</p>
        <label className="block text-sm" htmlFor="purchase-code">2. Enter the code from the bot here. Keep this code private.</label>
        <div className="flex flex-wrap gap-2">
          <input id="purchase-code" className="w-40 border bg-transparent px-3 py-2 tracking-widest" inputMode="numeric" autoComplete="one-time-code"
            placeholder="000000" required pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g,''))} />
          <button className="bg-sky-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 rounded-xl" disabled={busy || code.length !== 6}>Confirm chat</button>
        </div>
      </form>}
      {error && <p role="alert" className="mt-2 text-sm text-red-500">{error}</p>}
    </section>
  );
}
