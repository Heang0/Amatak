'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Link } from '@/navigation';

const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const panel = 'rounded-xl border border-gray-200/80 bg-white p-4 text-sm text-gray-900 dark:border-white/10 dark:bg-[#13161F] dark:text-white sm:p-5';
const row = 'flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 py-3 last:border-0 dark:border-white/10 [overflow-wrap:anywhere]';
type Entry = {
  id: string; title: string; title_km: string; stock: number; old_stock: number; new_stock: number;
  created: string; expires: string; current: boolean; active: boolean; changed_at: string;
  name: string; name_km: string; amount: number; currency: string; paid_at: string; created_at: string;
  status: string; billing_cycle: string; at: string;
};

export function MerchantPanel({kind, version=0, dayFilter='all'}: {
  kind:'stock'|'dashboard'|'payments'|'sessions';
  version?:number;
  dayFilter?:'all'|'today'|'7'|'30';
}) {
  const token = useAuthStore(s=>s.user?.token);
  const km = useLocale() === 'km';
  const t = (en:string,kh:string)=>km?kh:en;
  const date = (s:string)=>new Date(s).toLocaleString(km?'km-KH':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Phnom_Penh'});
  const [cursor,setCursor] = useState<string[]>([]);
  const [retry,reload] = useState(0);
  const [failure,fail] = useState<number | null>(null);
  const [entries,setEntries] = useState<Entry[]>();
  const [low,setLow] = useState<Entry[]>([]);
  useEffect(()=>setCursor([]),[version]);
  useEffect(()=>{
    if(!token) return;
    const ctrl = new AbortController();
    fail(null);
    setEntries(undefined);
    fetch(api+'/api/merchant/'+kind+(cursor.length?'?before='+cursor[cursor.length-1]:''),{
      signal:ctrl.signal,headers:{Authorization:'Bearer '+token},cache:'no-store',
    }).then(async res=>{
      if(!res.ok) {
        if(!ctrl.signal.aborted) fail(res.status);
        return;
      }
      const data = await res.json();
      if(ctrl.signal.aborted) return;
      setEntries(kind==='dashboard'?data.activity:data);
      setLow(data.low || []);
    }).catch(()=>{if(!ctrl.signal.aborted) fail(0)});
    return ()=>ctrl.abort();
  },[token,kind,cursor,retry,version]);
  const title = {
    stock:t('Stock adjustments','ប្រវត្តិកែប្រែស្តុក'), dashboard:t('Recent activity','សកម្មភាពថ្មីៗ'),
    payments:t('Payment history','ប្រវត្តិទូទាត់'), sessions:t('Audit log','កំណត់ហេតុ'),
  }[kind];
  const empty = t('No records yet','មិនទាន់មានទិន្នន័យ');
  const problem = failure === 401 ? t('Sign in again to load this section.','សូមចូលគណនីម្តងទៀត ដើម្បីមើលផ្នែកនេះ។')
    : failure === 404 ? t('This section or store was not found on the server.','រកមិនឃើញផ្នែកនេះ ឬហាងនេះនៅលើម៉ាស៊ីនមេទេ។')
    : failure === 403 ? t('This account cannot access this section.','គណនីនេះមិនមានសិទ្ធិចូលមើលផ្នែកនេះទេ។')
    : failure === 0 ? t('Cannot reach the server. Check your connection.','មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យការតភ្ជាប់។')
    : t('Unable to load. Please refresh.','មិនអាចផ្ទុកបាន។ សូមផ្ទុកឡើងវិញ។');
  const filteredEntries = entries?.filter(entry => {
    if (dayFilter === 'all') return true;
    const rawDate = kind === 'stock' ? entry.changed_at : kind === 'sessions' ? entry.created : '';
    if (!rawDate) return true;
    const timestamp = new Date(rawDate).getTime();
    if (!Number.isFinite(timestamp)) return true;
    const start = new Date();
    if (dayFilter === 'today') start.setHours(0, 0, 0, 0);
    else start.setDate(start.getDate() - (dayFilter === '7' ? 7 : 30));
    return timestamp >= start.getTime();
  });
  return <div className={kind==='dashboard'?'grid gap-4 lg:grid-cols-2':''}>
    {kind==='dashboard' && entries && <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t('Low stock · 5 or fewer','ស្តុកតិច · ៥ ឬតិចជាងនេះ')}</h2>
        <Link className="underline" href="/admin/inventory">{t('Inventory','ស្តុក')}</Link>
      </div>
      {low.map(p=><div className={row} key={p.id}><span>{km && p.title_km || p.title}</span>
        <strong className="text-red-600 dark:text-red-400">{p.stock || t('Out of stock','អស់ស្តុក')}</strong></div>)}
      {!low.length && <p className="mt-3">{t('No low-stock products','គ្មានទំនិញជិតអស់ស្តុក')}</p>}
    </section>}
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">{title}</h2>
        <button type="button" className="underline rounded-xl" onClick={()=>reload(n=>n+1)}>{t('Refresh','ផ្ទុកឡើងវិញ')}</button>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {failure !== null ? <p role="alert">{problem}{failure ? ' ('+failure+')' : ''}</p> :
          !entries ? <p aria-busy="true">…</p> : !filteredEntries?.length ? <p className="mt-3">{empty}</p> :
          filteredEntries.slice(0,kind==='stock'?20:filteredEntries.length).map((e,i)=>
            <div key={e.id || i} className={row}>
              {kind==='dashboard' && <><span>{e.amount==null?t('Product added','ទំនិញបានបន្ថែម')+' · '+e.status:
                '#'+e.id.slice(-6)+' · '+e.status+' · '+e.amount+' '+e.currency}</span><small>{date(e.at)}</small></>}
              {kind==='stock' && <><span>{e.title} · <b>{e.old_stock} → {e.new_stock}</b></span><small>{date(e.changed_at)}</small></>}
              {kind==='payments' && <><span>{km && e.name_km || e.name} · {e.billing_cycle} · {date(e.paid_at || e.created_at)}</span>
                <b>{e.amount} {e.currency} · {e.status}</b></>}
              {kind==='sessions' && <><span>{date(e.created)}</span><b className={e.active?'text-emerald-600':''}>
                {e.current?t('This session','ការចូលបច្ចុប្បន្ន'):e.active?t('Active','សកម្ម'):t('Ended','បានបញ្ចប់')}</b>
                {e.active && <small>{t('Expires','ផុតកំណត់')} {date(e.expires)}</small>}</>}
            </div>)}
      </div>
      {kind==='stock' && entries && <div className="flex justify-between">
        {!!cursor.length && <button onClick={()=>setCursor(cursor.slice(0,-1))}>{t('Newer','ថ្មីជាង')}</button>}
        {entries.length>20 && <button onClick={()=>setCursor([...cursor,entries[19].id])}>{t('Older','ចាស់ជាង')}</button>}
      </div>}
    </section>
  </div>;
}
