'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useBaseDomain, storeUrl } from '@/lib/hooks/useBaseDomain';

export function slugFromName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || (name.trim() ? 'shop' : '');
}

export default function StoreUrlField({ value, onChange, saved, readOnly = false }: {
  value: string;
  onChange: (value: string) => void;
  saved?: string;
  readOnly?: boolean;
}) {
  const token = useAuthStore(state => state.user?.token);
  const km = useLocale() === 'km';
  const domain = useBaseDomain();
  const [result, setResult] = useState<{ base: string; slug?: string }>();
  const unchanged = saved !== undefined && value === saved;
  const base = value.replace(/-$/, '');
  const checked = result?.base === base;
  const suggestion = checked && !unchanged ? result?.slug : undefined;
  const taken = suggestion && suggestion !== base;
  const url = storeUrl(domain, suggestion || base);

  useEffect(() => {
    if (!token || !base || unchanged) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
        const res = await fetch(api + '/api/stores/slug/availability?slug=' + encodeURIComponent(base), {
          signal: controller.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + token },
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setResult({base, slug: data.slug});
      } catch {
        if (!controller.signal.aborted) setResult({base});
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [base, unchanged, token]);

  return (
    <div className="min-w-0 flex-1">
      <input id="store-slug" type="text" value={value} required autoComplete="off" autoCapitalize="none" readOnly={readOnly}
        aria-label={km ? 'តំណហាងដែលបង្កើតដោយស្វ័យប្រវត្តិ' : 'Automatically generated store URL'}
        spellCheck={false} aria-describedby="store-url-status" placeholder="jebjob"
        onChange={e => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, ''))}
        onBlur={() => { if (!unchanged && base !== value) onChange(base); }}
        className={`w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base outline-none dark:border-gray-700 dark:bg-[#080808] ${readOnly ? 'cursor-not-allowed text-gray-500 dark:text-gray-400' : 'focus:ring-2 focus:ring-[#F97316]'}`} />
      <div id="store-url-status" aria-live="polite" className="mt-2 break-all text-sm leading-6">
        {readOnly && !base ? (km ? 'តំណនេះត្រូវបានបង្កើតដោយស្វ័យប្រវត្តិ។' : 'This address is generated automatically.')
          : !base ? (km ? 'ប្រើអក្សរឡាតាំង លេខ និងសញ្ញា -' : 'Use letters a–z, numbers and hyphens.')
          : unchanged ? storeUrl(domain, value)
          : !checked ? (km ? 'កំពុងពិនិត្យតំណ…' : 'Checking availability…')
          : !suggestion ? (km ? 'នឹងពិនិត្យតំណពេលរក្សាទុក។' : 'We’ll check the address when you save.')
          : taken && saved !== undefined ?
            <button type="button" className="text-left text-amber-700 underline dark:text-amber-300 rounded-xl" onClick={() => onChange(suggestion)}>
              {km ? 'តំណនេះត្រូវបានប្រើហើយ។ ប្រើ ' : 'Address taken. Use '}{url}
            </button>
          : <span className="text-emerald-700 dark:text-emerald-400">
              {taken ? (km ? 'តំណនេះត្រូវបានប្រើហើយ។ ហាងរបស់អ្នកនឹងប្រើ ' : 'Address taken. Your store will use ')
                : (km ? 'អាចប្រើបាន ' : 'Available ')}{url}
            </span>}
      </div>
    </div>
  );
}
