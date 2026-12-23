'use client';

import './print.css';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { AdminDataToolbar, AdminToolbarIconButton } from '@/components/dashboard/AdminDataToolbar';
import { Link } from '@/navigation';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { ArrowDownRight, ArrowUpRight, Download, Package, Printer, RefreshCw } from 'lucide-react';
import dynamic from 'next/dynamic';
import { getOptimizedImageUrl } from '@/lib/optimizedImageUrl';
import { useAuthStore } from '@/lib/store/useAuthStore';

const SalesChart = dynamic(() => import('@/components/dashboard/SalesChart'), { ssr: false });

interface Totals { revenue: number; orders: number; units: number }
interface Day extends Totals { date: string; pos: number; fees: number; discounts: number }
interface Product { _id: string; title?: string; titleKm?: string; imageUrl?: string; sku?: string; sales: number; units: number }
interface Report {
  store: { name: string; branding?: { logoUrl?: string } };
  daily: Day[];
  previous: Totals;
  products: Product[];
  generatedAt: string;
}

const card = 'rounded-xl bg-white dark:bg-[#131822] border border-gray-200 dark:border-white/10 break-inside-avoid print:bg-white print:text-black';
const avg = (row: Totals) => row.orders ? row.revenue / row.orders : 0;

function csvCell(value: string | number) {
  if (typeof value === 'number') return String(value);
  const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export default function ReportsPage() {
  const user = useAuthStore(state => state.user);
  const km = useLocale() === 'km';
  const tr = (en: string, kh: string) => km ? kh : en;
  const [preset, setDays] = useState(30);
  const today = new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const [from,setFrom] = useState(today);
  const [to,setTo] = useState(today);
  const days = preset || (Date.parse(to)-Date.parse(from))/86400000+1;
  const valid = days>0 && days<=365 && (preset>0 || to<=today);
  const period = preset ? 'days='+preset : 'from='+from+'&to='+to;
  const [currency, setCurrency] = useState('USD');
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const [version, refresh] = useState(0);
  const [result, setResult] = useState<{ key: string; locked?: boolean; report?: Report }>();
  const key = [user?._id, period, currency, version].join('/');
  const loading = result?.key !== key;
  const data = loading ? undefined : result?.report;

  useEffect(() => {
    if (!user?.token || !valid) return;
    const controller = new AbortController();
    const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
    fetch(api + '/api/analytics/sales?' + period + '&currency=' + currency, {
      headers: { Authorization: 'Bearer ' + user.token }, signal: controller.signal, cache: 'no-store',
    }).then(async res => {
      if (res.status === 403 && (await res.json()).code === 'PLAN_ANALYTICS') {
        if (!controller.signal.aborted) setResult({ key, locked: true });
        return;
      }
      if (!res.ok) throw new Error();
      const report = await res.json();
      if (!controller.signal.aborted) setResult({ key, report });
    }).catch(() => { if (!controller.signal.aborted) setResult({ key }); });
    return () => controller.abort();
  }, [key, user?.token, currency, period, valid]);

  const daily = data?.daily || [];
  const total = daily.reduce((sum, d) => ({
    revenue: sum.revenue + d.revenue, orders: sum.orders + d.orders, units: sum.units + d.units,
    pos: sum.pos + d.pos, fees: sum.fees + d.fees, discounts: sum.discounts + d.discounts,
  }), { revenue: 0, orders: 0, units: 0, pos: 0, fees: 0, discounts: 0 });
  const previous = data?.previous || { revenue: 0, orders: 0, units: 0 };
  const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: currency === 'USD' ? 2 : 0 });
  const money = (value: number) => moneyFormat.format(value);
  const date = (value: string, year = false) => new Date(value).toLocaleDateString(km ? 'km-KH' : 'en-GB', {
    timeZone: 'Asia/Phnom_Penh', day: 'numeric', month: 'short', year: year ? 'numeric' : undefined,
  });
  const name = (p: Product) => (km && p.titleKm) || p.title || p.titleKm || tr('Removed product', 'ទំនិញដែលបានលុប');
  const online = total.revenue - total.pos;
  const share = total.revenue ? Math.round(100 * online / total.revenue) : 0;
  const stats = [
    { label: tr('Total collected', 'ប្រាក់ទទួលបានសរុប'), value: total.revenue, prev: previous.revenue, cash: true },
    { label: tr('Paid orders', 'ការបញ្ជាទិញបានបង់ប្រាក់'), value: total.orders, prev: previous.orders },
    { label: tr('Average order', 'តម្លៃមធ្យមក្នុងមួយការបញ្ជាទិញ'), value: avg(total), prev: avg(previous), cash: true },
    { label: tr('Units sold', 'ចំនួនទំនិញលក់បាន'), value: total.units, prev: previous.units },
  ];
  const labels = { revenue: tr('Sales', 'ការលក់'), orders: tr('Orders', 'ការបញ្ជាទិញ') };

  function exportCsv() {
    if (!data) return;
    const rows = [
      [data.store.name, currency, 'Asia/Phnom_Penh', daily[0].date, daily[daily.length - 1].date],
      ...stats.map(s => [s.label, Number(s.value.toFixed(2))]), [],
      ['Date', 'Collected', 'Orders', 'Units', 'Online', 'POS', 'Delivery fees', 'Discounts'],
      ...daily.map(d => [d.date, d.revenue, d.orders, d.units, d.revenue - d.pos, d.pos, d.fees, d.discounts]
        .map(v => typeof v === 'number' ? Number(v.toFixed(2)) : v)),
      [], ['Top products', 'SKU', 'Units', 'Item sales before order discounts'],
      ...data.products.map(p => [name(p), p.sku || '', p.units, Number(p.sales.toFixed(2))]),
    ];
    const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sales-' + daily[0].date + '-' + daily[daily.length - 1].date + '-' + currency + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="sales-report space-y-4 text-gray-900 dark:text-gray-100 tabular-nums print:text-black">
      <div className="min-w-0">
        <AdminPageTitle>{tr('Sales report', 'របាយការណ៍លក់')}</AdminPageTitle>
        {data && <p className="mt-0.5 break-words text-xs text-slate-500">{data.store.name} · {date(daily[0].date, true)} – {date(daily[daily.length - 1].date, true)} · {currency}</p>}
      </div>
      <AdminDataToolbar
        actions={
          <>
            <AdminToolbarIconButton label={tr('Refresh', 'ផ្ទុកឡើងវិញ')} loading={loading} onClick={() => refresh(v => v + 1)}>
              <RefreshCw size={14} />
            </AdminToolbarIconButton>
            <AdminToolbarIconButton label={tr('Print or save PDF', 'បោះពុម្ព ឬរក្សាទុក PDF')} onClick={async () => {
              await document.fonts.ready;
              window.print();
            }} disabled={!data}>
              <Printer size={14} />
            </AdminToolbarIconButton>
            <AdminToolbarIconButton label={tr('Export CSV', 'នាំចេញ CSV')} onClick={exportCsv} disabled={!data}>
              <Download size={14} />
            </AdminToolbarIconButton>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 print:hidden">
          <select className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700" aria-label={tr('Period', 'រយៈពេល')} value={preset} onChange={e => setDays(Number(e.target.value))}>
            {[7, 30, 90, 365].map(n => <option key={n} value={n}>{km ? n + ' ថ្ងៃចុងក្រោយ' : 'Last ' + n + ' days'}</option>)}
            <option value={0}>{tr('Custom dates','ជ្រើសរើសកាលបរិច្ឆេទ')}</option>
          </select>
          {!preset && <>
            <label className="flex items-center gap-1 text-xs text-slate-500">{tr('From','ចាប់ពី')}<input type="date" className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700" max={today} value={from} onChange={e=>setFrom(e.target.value)}/></label>
            <label className="flex items-center gap-1 text-xs text-slate-500">{tr('Through','ដល់')}<input type="date" className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700" min={from} max={today} value={to} onChange={e=>setTo(e.target.value)}/></label>
          </>}
          <select className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700" aria-label={tr('Currency', 'រូបិយប័ណ្ណ')} value={currency} onChange={e => setCurrency(e.target.value)}>
            <option>USD</option><option>KHR</option>
          </select>
        </div>
      </AdminDataToolbar>
      {!valid ? <p role="alert">{tr('Choose 1–365 days ending no later than today.','ជ្រើសរើសពី ១ ដល់ ៣៦៥ ថ្ងៃ ត្រឹមថ្ងៃនេះ។')}</p> : !loading && result?.locked ? (
        <section className={card + ' p-8 text-center'}>
          <p>{tr('Choose a plan with advanced analytics to view sales reports.', 'សូមជ្រើសរើសគម្រោងដែលមានការវិភាគកម្រិតខ្ពស់ ដើម្បីមើលរបាយការណ៍លក់។')}</p>
          <Link className="mt-4 inline-block font-bold text-[#F97316]" href="/admin/upgrade">{tr('View plans', 'មើលគម្រោង')}</Link>
        </section>
      ) : !data ? (
        <div role="status" className={card + ' p-10 text-center text-sm'}>
          {loading ? tr('Loading report…', 'កំពុងផ្ទុករបាយការណ៍…') : <button onClick={() => refresh(v => v + 1)}>{tr('Could not load report. Try again', 'មិនអាចផ្ទុករបាយការណ៍បានទេ។ សាកល្បងម្ដងទៀត')}</button>}
        </div>
      ) : <>
        <section className="report-summary hidden print:block">
          <table>
            <thead><tr>
              <th>{tr('Summary', 'សង្ខេប')}</th>
              <th>{tr('Selected period', 'រយៈពេលដែលបានជ្រើស')}</th>
              <th>{tr('Previous period', 'រយៈពេលមុន')}</th>
            </tr></thead>
            <tbody>{stats.map(s => <tr key={s.label}>
              <th scope="row">{s.label}</th>
              <td>{s.cash ? money(s.value) : s.value.toLocaleString()}</td>
              <td>{s.cash ? money(s.prev) : s.prev.toLocaleString()}</td>
            </tr>)}</tbody>
          </table>
        </section>
        <section className={card + ' grid grid-cols-2 lg:grid-cols-4 print:hidden'}>
          {stats.map((s, i) => {
            const change = s.prev ? (s.value - s.prev) / s.prev * 100 : null;
            return <div key={s.label} className={'min-w-0 p-4 sm:p-5 border-gray-200/80 dark:border-white/10 ' + (i % 2 ? 'border-l ' : '') + (i >= 2 ? 'border-t lg:border-t-0 print:border-t-0 ' : '') + (i === 2 ? 'lg:border-l print:border-l' : '')}>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">{s.label}</p>
              <p className="my-2 text-xl xl:text-2xl font-extrabold break-words">{s.cash ? money(s.value) : s.value.toLocaleString()}</p>
              <div className="flex flex-wrap items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                {change !== null && <span className={'inline-flex items-center font-bold ' + (change < 0 ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400')}>
                  {change < 0 ? <ArrowDownRight size={14} /> : change > 0 ? <ArrowUpRight size={14} /> : null}{Math.abs(change).toFixed(1)}%
                </span>}
                {tr('Prior', 'គ្រាមុន')} {s.cash ? money(s.prev) : s.prev.toLocaleString()}
              </div>
            </div>;
          })}
        </section>
        <div className="grid gap-5 xl:grid-cols-3 print:block">
          <section className={card + ' min-w-0 p-4 sm:p-6 xl:col-span-2 print:hidden'}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold">{metric === 'revenue' ? tr('Daily sales', 'ការលក់ប្រចាំថ្ងៃ') : tr('Daily orders', 'ការបញ្ជាទិញប្រចាំថ្ងៃ')}</h2>
              <div className="rounded-xl flex bg-gray-100 p-1 dark:bg-white/10 print:hidden">
                {(['revenue', 'orders'] as const).map(m => <button key={m} aria-pressed={metric === m} onClick={() => setMetric(m)} className={'px-3 py-1.5 text-xs font-semibold ' + (metric === m ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 dark:text-gray-300')}>{labels[m]}</button>)}
              </div>
            </div>
            <div className="h-64 print:h-48">
              {total.orders ? <SalesChart daily={daily} metric={metric} date={date} money={money} labels={labels} /> : <div className="grid h-full place-items-center text-center text-sm text-gray-500">{tr('No paid orders in this period and currency.', 'មិនមានការបញ្ជាទិញបានបង់ប្រាក់ក្នុងរយៈពេល និងរូបិយប័ណ្ណនេះទេ។')}</div>}
            </div>
          </section>
          <section className={card + ' report-channels p-5 sm:p-6'}>
            <h2 className="font-bold">{tr('Sales by channel', 'ការលក់តាមបណ្តាញ')}</h2>
            <div className="flex h-3 my-5 bg-gray-100 dark:bg-white/10 print:hidden">
              <div className="bg-[#F97316]" style={{ width: share + '%' }} />
              <div className="bg-blue-500" style={{ width: (total.revenue ? 100 - share : 0) + '%' }} />
            </div>
            {[[tr('Online', 'អនឡាញ'), online, share], ['POS', total.pos, total.revenue ? 100 - share : 0]].map(([label, value, pct], i) =>
              <div key={label} className="flex items-center gap-2 text-sm mb-4"><span className={'h-2 w-2 ' + (i ? 'bg-blue-500' : 'bg-[#F97316]')} />{label} <span className="text-xs text-gray-500">{pct}%</span><strong className="ml-auto">{money(Number(value))}</strong></div>)}
            <dl className="mt-6 border-t dark:border-white/10 pt-4 space-y-3 text-sm">
              {[[tr('Item sales', 'ការលក់ទំនិញ'), total.revenue - total.fees + total.discounts], [tr('Discounts', 'បញ្ចុះតម្លៃ'), -total.discounts], [tr('Delivery fees', 'ថ្លៃដឹកជញ្ជូន'), total.fees], [tr('Collected', 'ប្រាក់ទទួលបាន'), total.revenue]].map(([label, value]) =>
                <div key={label} className="flex justify-between gap-2 last:font-bold"><dt>{label}</dt><dd>{money(Number(value) || 0)}</dd></div>)}
            </dl>
          </section>
        </div>
        <section className={card + ' report-products'}>
          <h2 className="font-bold px-5 py-4">{tr('Top 10 products by units sold', 'ទំនិញលក់ដាច់បំផុត ១០ មុខតាមចំនួន')}</h2>
          <table className="w-full table-fixed text-sm">
            <thead className="bg-gray-50 dark:bg-white/5 text-xs text-gray-500 dark:text-gray-400">
              <tr><th className="text-left pl-4 py-3 w-1/2">{tr('Product', 'ទំនិញ')}</th><th className="w-1/6">{tr('Units', 'ចំនួន')}</th><th className="text-right pr-4">{tr('Item sales', 'ការលក់ទំនិញ')}</th></tr>
            </thead>
            <tbody>{data.products.map((p, i) => <tr key={p._id} className="border-t border-gray-200/80 dark:border-white/10 break-inside-avoid">
              <td className="py-3 pl-4"><div className="flex gap-3 items-center">
                <span className="text-xs text-gray-400">{i + 1}</span>
                {p.imageUrl ? <img className="hidden sm:block h-10 w-10 object-cover" alt="" src={getOptimizedImageUrl(p.imageUrl, 150)} /> : <Package size={18} className="hidden sm:block text-gray-400" />}
                <div className="min-w-0"><p className="font-semibold break-words">{name(p)}</p><p className="text-xs text-gray-500 truncate">{p.sku}</p></div>
              </div></td>
              <td className="text-center">{p.units.toLocaleString()}</td><td className="text-right font-semibold pr-4 break-words">{money(p.sales)}</td>
            </tr>)}
            {!data.products.length && <tr><td className="p-6 text-center text-gray-500" colSpan={3}>{tr('No products sold', 'មិនមានទំនិញលក់ចេញ')}</td></tr>}
            </tbody>
          </table>
        </section>
        <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">{tr('Paid orders excluding cancellations, by order date in Cambodia (UTC+7). Compared with the previous ' + days + ' days. Item sales exclude delivery and are shown before order discounts.', 'គិតតែការបញ្ជាទិញដែលបានបង់ប្រាក់ និងមិនបានលុបចោល តាមថ្ងៃបញ្ជាទិញនៅកម្ពុជា (UTC+7)។ ប្រៀបធៀបនឹង ' + days + ' ថ្ងៃមុន។ ការលក់ទំនិញមិនរាប់ថ្លៃដឹក និងមុនបញ្ចុះតម្លៃលើការបញ្ជាទិញ។')}</p>
      </>}
    </div>
  );
}
