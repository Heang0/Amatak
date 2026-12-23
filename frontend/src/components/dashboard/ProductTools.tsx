'use client';

import { useState } from 'react';
import { clearAdminCache } from '@/lib/cache/adminCache';

type Field = 'price' | 'stock' | 'discountPercentage';

export function ProductTools({ km, token, selected, onSaved }: {
  km: boolean;
  token: string;
  selected: string[];
  onSaved: () => void;
}) {
  const t = (en: string, kh: string) => km ? kh : en;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [field, setField] = useState<Field>('price');
  const [value, setValue] = useState('');

  if (!selected.length) return null;

  const valid = value !== '' && Number.isFinite(+value) && +value >= 0
    && (field !== 'stock' || (Number.isInteger(+value) && +value <= 2147483647))
    && (field !== 'discountPercentage' || +value <= 100);

  async function applyToSelected() {
    if (!valid || busy) return;
    setBusy(true);
    setMessage('');
    let saved = 0;
    let reason = '';

    for (const id of selected) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ [field]: Number(value) }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          reason = data.message || String(res.status);
          break;
        }
        saved++;
      } catch {
        reason = t('Check connection and refresh before retrying.', 'ពិនិត្យការតភ្ជាប់ រួចផ្ទុកឡើងវិញ។');
        break;
      }
    }

    setMessage(t('Saved ', 'បានរក្សាទុក ') + saved + '/' + selected.length + (reason ? ` · ${reason}` : ''));
    setBusy(false);
    if (saved) {
      clearAdminCache();
      onSaved();
    }
  }

  const control = 'h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 disabled:opacity-50';

  return (
    <fieldset disabled={busy} className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200/80 bg-white p-3 text-xs">
      <strong className="text-slate-700">{selected.length} {t('selected', 'បានជ្រើស')}</strong>
      <select className={control} value={field} onChange={event => {
        setField(event.target.value as Field);
        setValue('');
      }}>
        <option value="price">{t('Price', 'តម្លៃ')}</option>
        <option value="stock">{t('Stock', 'ស្តុក')}</option>
        <option value="discountPercentage">{t('Discount', 'បញ្ចុះតម្លៃ')} %</option>
      </select>
      <input
        type="number"
        min="0"
        step="any"
        aria-label={field}
        className={`${control} w-24`}
        value={value}
        onChange={event => setValue(event.target.value)}
      />
      <button
        type="button"
        disabled={!valid}
        className="h-8 rounded-md bg-[#F97316] px-3 text-xs font-medium text-white hover:bg-orange-600 disabled:opacity-50"
        onClick={() => void applyToSelected()}
      >
        {t('Apply to selected', 'អនុវត្ត')}
      </button>
      {message && <p role="status" className="basis-full text-xs text-slate-500">{message}</p>}
    </fieldset>
  );
}
