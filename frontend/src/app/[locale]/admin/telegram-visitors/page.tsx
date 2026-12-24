'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getMyStore } from '@/lib/cache/adminCache';
import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import {
  Send, Users, UserPlus, Activity,
  Calendar, RefreshCw, Search
} from 'lucide-react';

interface Visitor {
  id: string;
  first_name: string;
  last_name: string;
  username: string | null;
  photo_url?: string | null;
  first_source: 'bot_start' | 'mini_app';
  first_seen_at: string;
  last_seen_at: string;
}

interface Stats {
  total: number;
  new_today: number;
  new_this_week: number;
  active_this_week: number;
}

export default function TelegramVisitorsPage() {
  const user = useAuthStore(s => s.user);
  const km = useLocale() === 'km';
  const t = (en: string, kh: string) => km ? kh : en;

  const [stats, setStats] = useState<Stats | null>(null);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user?.token) return;

    const controller = new AbortController();

    setLoading(true);
    setError(false);
    setEnabled(false);
    setStats(null);
    setVisitors([]);

    async function load() {
      try {
        const store = await getMyStore(
          user!.token,
          user!._id
        );

        if (!store?._id) {
          throw new Error('Store not found');
        }

        const api = process.env.NEXT_PUBLIC_API_URL
          || 'http://localhost:5000';

        const response = await fetch(
          `${api}/api/stores/${store._id}/telegram-visitors`,
          {
            headers: {
              Authorization: `Bearer ${user!.token}`
            },
            signal: controller.signal,
            cache: 'no-store'
          }
        );

        if (!response.ok) {
          throw new Error('Request failed');
        }

        const data = await response.json();

        if (controller.signal.aborted) return;

        setEnabled(data.enabled === true);
        setStats(data.stats || null);
        setVisitors(
          Array.isArray(data.visitors) ? data.visitors : []
        );
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [user, refresh]);

  const filtered = visitors.filter(v =>
    `${v.first_name} ${v.last_name} ${v.username || ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const date = (value: string) =>
    new Date(value).toLocaleString(
      km ? 'km-KH' : 'en-GB',
      {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Phnom_Penh'
      }
    );

  const cards = [
    {
      label: t('Total Visitors', 'អ្នកចូលមើលសរុប'),
      value: stats?.total || 0,
      icon: Users,
      color: 'text-blue-600 bg-blue-500/10'
    },
    {
      label: t('New - 24 Hours', 'អ្នកចូលមើលថ្មី ២៤ ម៉ោង'),
      value: stats?.new_today || 0,
      icon: UserPlus,
      color: 'text-emerald-600 bg-emerald-500/10'
    },
    {
      label: t('New - 7 Days', 'អ្នកចូលមើលថ្មី ៧ ថ្ងៃ'),
      value: stats?.new_this_week || 0,
      icon: Calendar,
      color: 'text-purple-600 bg-purple-500/10'
    },
    {
      label: t('Active - 7 Days', 'សកម្មក្នុងរយៈពេល ៧ ថ្ងៃ'),
      value: stats?.active_this_week || 0,
      icon: Activity,
      color: 'text-orange-600 bg-orange-500/10'
    }
  ];

  const panel = 'bg-white dark:bg-[#13161F] border border-gray-200/80 dark:border-white/10 rounded-xl shadow-sm';

  return (
    <div className="space-y-4">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <AdminPageTitle>
            {t('Telegram Visitors', 'អ្នកចូលមើលតាម Telegram')}
          </AdminPageTitle>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              'Unique visitors from your store bot and Mini App',
              'អ្នកចូលមើលហាងតាម Telegram Bot និង Mini App'
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefresh(n => n + 1)}
          className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-white/10 px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          {t('Refresh', 'ផ្ទុកឡើងវិញ')}
        </button>
      </div>

      {loading ? (
        <div className={`${panel} p-12 text-center`}>
          {t('Loading visitors...', 'កំពុងផ្ទុកទិន្នន័យ...')}
        </div>
      ) : error ? (
        <div role="alert" className={`${panel} p-8 text-center text-red-500`}>
          {t(
            'Unable to load visitors. Please refresh.',
            'មិនអាចផ្ទុកទិន្នន័យបាន។ សូមផ្ទុកឡើងវិញ។'
          )}
        </div>
      ) : !enabled ? (
        <div className={`${panel} p-12 text-center`}>
          <Send size={36} className="mx-auto mb-4 text-gray-400" />
          <h3 className="font-bold">
            {t(
              'Visitor tracking is not enabled yet',
              'មុខងារតាមដានអ្នកចូលមើលមិនទាន់ដំណើរការ'
            )}
          </h3>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map(card => (
              <div key={card.label} className={`${panel} p-5`}>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                  <card.icon size={22} />
                </div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {card.label}
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-white">
                  {card.value.toLocaleString()}
                </h3>
              </div>
            ))}
          </div>

          <section className={`${panel} overflow-hidden`}>
            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold">
                  {t('Recent Visitors', 'អ្នកចូលមើលថ្មីៗ')}
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  {t('Latest 100 visitors', 'អ្នកចូលមើល ១០០ នាក់ចុងក្រោយ')}
                </p>
              </div>

              <div className="relative">
                <Search size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={t('Search visitors...', 'ស្វែងរកអ្នកចូលមើល...')}
                  aria-label={t('Search visitors', 'ស្វែងរកអ្នកចូលមើល')}
                  className="w-full sm:w-64 rounded-xl border border-gray-200 dark:border-white/10 bg-transparent pl-9 pr-3 py-2.5 text-sm outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-white/5 text-gray-500 dark:text-gray-400 text-xs">
                  <tr>
                    <th className="p-4">{t('Visitor', 'អ្នកចូលមើល')}</th>
                    <th className="p-4">{t('Source', 'ប្រភព')}</th>
                    <th className="p-4">{t('First Visit', 'ចូលមើលដំបូង')}</th>
                    <th className="p-4">{t('Last Visit', 'ចូលមើលចុងក្រោយ')}</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {filtered.map(v => {
                    const name = [v.first_name, v.last_name]
                      .filter(Boolean).join(' ') || 'Visitor';

                    return (
                      <tr key={v.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 shrink-0 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
                              {v.photo_url ? (
  <span className="relative block h-full w-full overflow-hidden rounded-full">
    <span className="absolute inset-0 flex items-center justify-center">
      {name.charAt(0).toUpperCase()}
    </span>
    <img
      src={v.photo_url}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="absolute inset-0 h-full w-full rounded-full object-cover"
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  </span>
) : name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold">
  {v.username ? (
    <a
      href={`https://t.me/${v.username}`}
      target="_blank"
      rel="noopener noreferrer"
      className="hover:text-orange-500 hover:underline transition-colors"
    >
      {name}
    </a>
  ) : name}
</div>
                              <div className="text-xs text-gray-500">
                                {v.username ? (
  <a
    href={`https://t.me/${v.username}`}
    target="_blank"
    rel="noopener noreferrer"
    className="text-[#229ED9] hover:underline font-medium"
  >
    @{v.username}
  </a>
) : t('No username', 'គ្មានឈ្មោះអ្នកប្រើ')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className="rounded-lg px-2.5 py-1 text-xs font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            {v.first_source === 'mini_app' ? 'Mini App' : 'Telegram Bot'}
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                          {date(v.first_seen_at)}
                        </td>
                        <td className="p-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                          {date(v.last_seen_at)}
                        </td>
                      </tr>
                    );
                  })}

                  {!filtered.length && (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-gray-400">
                        <Users size={32} className="mx-auto mb-3 opacity-50" />
                        {t('No visitors found', 'រកមិនឃើញអ្នកចូលមើល')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
