'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import type { CustomerInfo } from '@/lib/store/useCustomerAuthStore';

type Details = { name: string; phone: string; address: string };
type Entry = { recipientName: string; phoneNumber: string; addressString: string; isDefault: boolean };
const endpoint = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/users/telegram-delivery';

function readDetails(key: string) {
  if (!key) return null;
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if ([data?.name, data?.phone, data?.address].every(v => typeof v === 'string' && v.trim())) {
      return data as Details;
    }
  } catch { /* Storage can be unavailable in a webview. */ }
  return null;
}

// The checkout router remounts the form whenever the store or customer changes.
// Old device-only entries are drafts until explicitly saved by the customer.
export function useTelegramDelivery(user: CustomerInfo | null) {
  const key = user?.merchantTelegramCustomer && user.storeId && user._id
    ? `amatak:telegram-delivery:${user.storeId}:${user._id}` : '';
  const [initial] = useState(() => readDetails(key));
  return { key, initial, token: user?.token, userName: user?.name };
}

export function TelegramDeliveryDetails({ delivery, name, phone, address, isKm, onSelect, refreshKey = 0 }: Details & {
  delivery: ReturnType<typeof useTelegramDelivery>;
  isKm: boolean;
  onSelect: (entry: Entry) => void;
  refreshKey?: number;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(true);
  const [retry, setRetry] = useState(0);
  const { key, token } = delivery;
  const restore = useEffectEvent((rows: Entry[]) => {
    const preferred = rows.find(row => row.isDefault) || rows[0];
    if (preferred && !phone && !address && (!name || name === delivery.userName)) onSelect(preferred);
  });
  useEffect(() => {
    if (!key || !token) return;
    const controller = new AbortController();
    const signal = controller.signal;
    fetch(endpoint, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal })
      .then(async res => {
        if (!res.ok) throw new Error();
        const rows = await res.json();
        if (!Array.isArray(rows)) throw new Error();
        if (signal.aborted) return;
        setEntries(rows);
        setError(false);
        restore(rows);
      })
      .catch(() => { if (!signal.aborted) setError(true); })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [key, token, retry, refreshKey]);
  if (!delivery.key) return null;
  const details = { recipientName: name.trim(), phoneNumber: phone.trim(), addressString: address.trim() };
  const selected = entries.findIndex(row => row.recipientName === details.recipientName &&
    row.phoneNumber === details.phoneNumber && row.addressString === details.addressString);
  async function persist() {
    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(details),
      });
      if (!res.ok) throw new Error();
      const rows = await res.json();
      if (!Array.isArray(rows)) throw new Error();
      setEntries(rows);
      try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
      setError(false);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const hasMultiple = entries.length > 1;
  const showSaveButton = selected < 0 && details.recipientName && details.phoneNumber && details.addressString;
  if (!hasMultiple && !showSaveButton && !error) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium">
      {hasMultiple && <select className="w-full min-w-0 rounded-lg border bg-transparent p-2"
        aria-label={isKm ? 'អាសយដ្ឋានដែលបានរក្សាទុក' : 'Saved addresses'}
        value={selected} onChange={e => onSelect(entries[Number(e.target.value)])}>
        <option value={-1} disabled>{isKm ? 'ជ្រើសរើសអាសយដ្ឋាន' : 'Choose a saved address'}</option>
        {entries.map((row, i) => <option key={i} value={i}>{row.recipientName} · {row.addressString}</option>)}
      </select>}
      {showSaveButton &&
        <button type="button" className="min-h-10 underline underline-offset-4 disabled:opacity-50"
          disabled={busy} onClick={persist}>
          {isKm ? 'រក្សាទុកអាសយដ្ឋានក្នុងគណនី' : 'Save address to account'}
        </button>}
      {error && <div role="alert">{isKm ? 'មិនអាចធ្វើបច្ចុប្បន្នភាពអាសយដ្ឋានបានទេ។' : 'Could not sync addresses.'}{' '}
        <button type="button" className="underline" disabled={busy} onClick={() => { setBusy(true); setRetry(n => n + 1); }}>
          {isKm ? 'ផ្ទុកម្ដងទៀត' : 'Reload addresses'}
        </button>
      </div>}
    </div>
  );
}
