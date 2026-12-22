import { Link } from '@/navigation';

type Counter = { used: number; limit: number };
type Usage = {
  name: string;
  nameKm?: string;
  expired: boolean;
  expiresAt: string | null;
  daysLeft: number | null;
  categories: Counter;
  products: Counter;
  transactions: Counter;
};

export function PlanUsage({ usage, km }: { usage: Usage; km: boolean }) {
  const t = (en: string, kh: string) => km ? kh : en;
  const free = usage.name === 'Free';
  const limits: [string, Counter][] = [
    [t('Categories', 'ប្រភេទទំនិញ'), usage.categories],
    [t('Products', 'ទំនិញ'), usage.products],
  ];
  if (!free) limits.push([t('Paid orders this month', 'ការបញ្ជាទិញដែលបានទូទាត់ខែនេះ'), usage.transactions]);
  const expiring = usage.daysLeft !== null && usage.daysLeft <= 5;
  return (
    <section className="border border-gray-200 bg-white p-5 dark:border-white/10 dark:bg-[#13161F]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-gray-900 dark:text-white">
            {t('Current plan', 'គម្រោងបច្ចុប្បន្ន')} · {km && usage.nameKm || usage.name}
          </h2>
          {usage.expired && <p role="status" className="mt-1 text-sm text-amber-700 dark:text-amber-400">
            {t('Your paid plan expired. Free limits apply. Your existing data is safe.', 'គម្រោងបង់ប្រាក់បានផុតកំណត់។ ហាងប្រើគម្រោងឥតគិតថ្លៃ ហើយទិន្នន័យរបស់អ្នកនៅដដែល។')}
          </p>}
          {usage.expiresAt && <p className={expiring ? 'mt-1 text-sm font-semibold text-amber-700 dark:text-amber-400' : 'mt-1 text-sm text-gray-500 dark:text-gray-400'}>
            {t('Expires', 'ផុតកំណត់')} {new Date(usage.expiresAt).toLocaleDateString(km ? 'km-KH' : 'en-US')} · {usage.daysLeft} {t(usage.daysLeft === 1 ? 'day left' : 'days left', 'ថ្ងៃទៀត')}
          </p>}
        </div>
        <Link href="/admin/upgrade" className="bg-[#F97316] px-4 py-2 text-sm font-bold text-white hover:bg-orange-700">
          {t('Manage plan', 'គ្រប់គ្រងគម្រោង')}
        </Link>
      </div>
      <div className={`mt-5 grid gap-5 ${free ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
        {limits.map(([label, { used, limit }]) => (
          <div key={label} className="text-sm">
            <div className="flex justify-between gap-2 font-medium">
              <span>{label}</span><span className="whitespace-nowrap tabular-nums">{used} / {limit}</span>
            </div>
            <div className="my-2 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
              <div className={used >= limit ? 'h-full bg-red-500' : 'h-full bg-emerald-500'}
                style={{ width: (limit ? Math.min(100, used / limit * 100) : 100) + '%' }} />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {used > limit ? (used - limit) + t(' over limit', ' លើសកំណត់') :
                used === limit ? t('Limit reached', 'ដល់កំណត់') : (limit - used) + t(' remaining', ' នៅសល់')}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        {free
          ? t('Upgrade to accept online orders.', 'ដំឡើងគម្រោងដើម្បីទទួលការបញ្ជាទិញតាមអ៊ីនធឺណិត។')
          : t('Paid orders exclude cancellations. The count resets on the first of each month at 00:00 UTC.', 'មិនរាប់ការបញ្ជាទិញដែលបានលុបចោល។ ចំនួនចាប់ផ្ដើមឡើងវិញនៅថ្ងៃទី ១ រៀងរាល់ខែ ម៉ោង ០០:០០ UTC។')}
      </p>
    </section>
  );
}
