'use client';

import { useState } from 'react';
import type { CustomerInfo } from '@/lib/store/useCustomerAuthStore';

type Details = { name: string; phone: string; address: string };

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
// Never request the website profile address book with a merchant bot session.
export function useTelegramDelivery(user: CustomerInfo | null) {
  const key = user?.merchantTelegramCustomer && user.storeId && user._id
    ? `amatak:telegram-delivery:${user.storeId}:${user._id}` : '';
  const [initial] = useState(() => readDetails(key));
  return { key, initial };
}

export function TelegramDeliveryDetails({ delivery, name, phone, address, isKm }: Details & {
  delivery: ReturnType<typeof useTelegramDelivery>;
  isKm: boolean;
}) {
  const [saved, setSaved] = useState(delivery.initial);
  const [error, setError] = useState(false);
  if (!delivery.key) return null;
  const details = { name: name.trim(), phone: phone.trim(), address: address.trim() };
  const unchanged = saved && saved.name === details.name && saved.phone === details.phone && saved.address === details.address;
  function persist(value: Details | null) {
    try {
      if (value) localStorage.setItem(delivery.key, JSON.stringify(value));
      else localStorage.removeItem(delivery.key);
      setSaved(value);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 text-sm font-medium">
      {unchanged ? <span role="status">{isKm ? 'បានរក្សាទុកលើឧបករណ៍នេះ' : 'Saved on this device'}</span> :
        <button type="button" className="min-h-11 underline disabled:opacity-50"
          disabled={!details.name || !details.phone || !details.address} onClick={() => persist(details)}>
          {isKm ? 'រក្សាទុកព័ត៌មានដឹកជញ្ជូនលើឧបករណ៍នេះ' : 'Save delivery details on this device'}
        </button>}
      {saved && <button type="button" className="min-h-11 underline" onClick={() => persist(null)}>
        {isKm ? 'លុបព័ត៌មានដែលបានរក្សាទុក' : 'Forget saved details'}
      </button>}
      {error && <span role="alert">{isKm ? 'មិនអាចកែព័ត៌មានលើឧបករណ៍នេះបានទេ។' : 'Device storage is unavailable.'}</span>}
    </div>
  );
}
