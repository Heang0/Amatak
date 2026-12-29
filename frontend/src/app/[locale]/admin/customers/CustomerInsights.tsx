'use client';

import { useState } from 'react';

type Purchase = { _id: string; createdAt: string; totalAmount: number; currency?: string; orderStatus?: string };
type Buyer = {
  id?: string; name?: string; phone?: string; isGuest?: boolean;
  totalOrders?: number; totalSpent?: number; spentKHR?: number;
  lastOrderAt?: string; recentOrders?: Purchase[];
};

function segmentOf(c: Buyer, now: number) {
  const last = Date.parse(c.lastOrderAt || '');
  return {
    repeat: Number(c.totalOrders) >= 2,
    once: Number(c.totalOrders) === 1,
    inactive: Number.isFinite(last) && last <= now - 30 * 86400000
  };
}

export default function CustomerInsights({ rows, km }: { rows: readonly Buyer[]; km: boolean }) {
  const [open, setOpen] = useState(false);
  const [segment, choose] = useState<'all' | 'once' | 'repeat' | 'inactive'>('all');
  const [sort, sortBy] = useState<'last' | 'count' | 'usd' | 'khr'>('last');
  const [limit, show] = useState(8);
  const [asOf, setAsOf] = useState(0);
  const t = (kh: string, en: string) => km ? kh : en;
  const toggle = () => {
    setAsOf(Date.now());
    setOpen(!open);
  };
  const button = (
    <button type="button" aria-expanded={open} onClick={toggle}
      className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold leading-6">
      <span>{t('វិភាគអតិថិជន', 'Customer insights')} · {rows.length}</span>
      <span className="text-orange-700 dark:text-orange-300">{open ? t('បិទ', 'Close') : t('មើល', 'View')}</span>
    </button>
  );
  const box = 'mb-4 min-w-0 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 text-gray-900 dark:border-orange-900 dark:bg-orange-950/20 dark:text-white';
  if (!open) return <section className={box}>{button}</section>;
  const groups = [
    ['all', t('ទាំងអស់','All')], ['once', t('ទិញម្តង','One purchase')],
    ['repeat', t('ទិញម្តងទៀត','Repeat')], ['inactive', t('ខានទិញ ៣០ ថ្ងៃ','Inactive 30+ days')]
  ] as const;
  const buyers = rows.map(c => ({ c, flags: segmentOf(c, asOf) }));
  const score = (c: Buyer) => Number(sort === 'last' ? Date.parse(c.lastOrderAt || '') :
    sort === 'count' ? c.totalOrders : sort === 'usd' ? c.totalSpent : c.spentKHR) || 0;
  const visible = buyers.filter(b => segment === 'all' || b.flags[segment])
    .sort((a,b) => score(b.c) - score(a.c));
  const formatter = new Intl.DateTimeFormat(km ? 'km-KH' : 'en-GB', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium' });
  const date = (at?: string) => at && Number.isFinite(Date.parse(at)) ? formatter.format(new Date(at)) : '—';
  const money = (amount: number, currency: string) => currency === 'KHR'
    ? Number(amount).toLocaleString('en-US') + ' ៛' : '$' + Number(amount).toFixed(2);
  return (
    <section className={box}>
      {button}
      <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-300">
        {t('ផ្អែកលើបញ្ជីដែលបានត្រង។ គិតតែការបញ្ជាទិញដែលបានបង់ប្រាក់ និងមិនបានលុបចោល។',
          'Based on the filtered list. Paid, non-cancelled orders only.')}
      </p>
      <div className="my-3 flex flex-wrap items-center gap-2">
        {groups.map(([key,label]) => (
          <button type="button" key={key} aria-pressed={key === segment}
            onClick={() => { choose(key); show(8); }}
            className={'min-h-10 rounded-full px-3 text-xs font-semibold ' +
              (segment === key ? 'bg-orange-700 text-white' : 'bg-white ring-1 ring-gray-200 dark:bg-gray-900 dark:ring-gray-700')}>
            {label} · {key === 'all' ? buyers.length : buyers.filter(b => b.flags[key]).length}
          </button>
        ))}
        <select className="min-h-10 max-w-full rounded-lg bg-white px-2 text-sm dark:bg-gray-900 sm:ml-auto"
          aria-label={t('តម្រៀបតាម','Sort customers')} value={sort}
          onChange={e => { sortBy(e.target.value as typeof sort); show(8); }}>
          <option value="last">{t('ទិញចុងក្រោយ','Latest purchase')}</option>
          <option value="count">{t('ចំនួនបញ្ជាទិញ','Most orders')}</option>
          <option value="usd">{t('ចំណាយច្រើន','Top spend')} · USD</option>
          <option value="khr">{t('ចំណាយច្រើន','Top spend')} · KHR</option>
        </select>
      </div>
      {!visible.length && <p className="py-4 text-center text-sm">{t('គ្មានអតិថិជនក្នុងក្រុមនេះ','No customers in this group')}</p>}
      <div className="grid gap-2 md:grid-cols-2">
        {visible.slice(0,limit).map(({c,flags},i) => {
          const phone = (c.phone || '').replace(/[ ().-]/g, '');
          return (
            <details key={c.id || i} className="min-w-0 rounded-xl bg-white p-3 text-sm dark:bg-gray-900">
              <summary className="cursor-pointer break-words leading-6">
                <strong>{c.name || t('ភ្ញៀវ','Guest')}</strong>
                <span className="ml-2 text-xs text-orange-700 dark:text-orange-300">
                  {flags.repeat ? t('ទិញម្តងទៀត','Repeat') : ''}
                  {flags.inactive && ' · ' + t('ខានទិញ ៣០ ថ្ងៃ','Inactive 30+ days')}
                </span>
                <span className="mt-1 flex flex-wrap justify-between gap-1 text-xs">
                  <span>{c.totalOrders} {t('ការបញ្ជាទិញ','orders')} · {date(c.lastOrderAt)}</span>
                  <b>{[c.totalSpent ? money(c.totalSpent,'USD') : '', c.spentKHR ? money(c.spentKHR,'KHR') : ''].filter(Boolean).join(' + ') || '—'}</b>
                </span>
              </summary>
              {/^\+?\d{6,15}$/.test(phone) && <a className="inline-block py-3 font-semibold underline" href={'tel:' + phone}>{t('ហៅទូរសព្ទ','Call')} {phone}</a>}
              <div className="max-h-56 overflow-auto">
                {c.recentOrders?.map(o => <div key={o._id} className="flex flex-wrap justify-between gap-2 border-t border-gray-200 py-2 text-xs dark:border-gray-700">
                  <span>#{String(o._id).slice(-6).toUpperCase()} · {date(o.createdAt)}</span>
                  <span>{money(o.totalAmount,o.currency || 'USD')}</span>
                </div>)}
              </div>
            </details>
          );
        })}
      </div>
      {visible.length > limit && <button type="button" className="mt-3 rounded-lg px-3 py-2 text-sm font-bold" onClick={() => show(limit+8)}>{t('មើលបន្ថែម','Show more')}</button>}
    </section>
  );
}
