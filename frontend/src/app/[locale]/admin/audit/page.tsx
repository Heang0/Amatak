'use client';

import { AdminPageTitle } from '@/components/dashboard/AdminPageTitle';
import { MerchantPanel } from '@/components/dashboard/MerchantPanels';
import { useLocale } from 'next-intl';
import { useState } from 'react';

type AuditSection = 'all' | 'sessions' | 'stock';
type AuditDays = 'all' | 'today' | '7' | '30';

export default function MerchantAuditPage() {
  const isKm = useLocale() === 'km';
  const [auditSection, setAuditSection] = useState<AuditSection>('all');
  const [auditDays, setAuditDays] = useState<AuditDays>('all');

  return (
    <div className="min-w-0 space-y-4">
      <header>
        <AdminPageTitle>{isKm ? 'កំណត់ហេតុ' : 'Audit log'}</AdminPageTitle>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {isKm ? 'មើលសកម្មភាពគណនី និងប្រវត្តិកែប្រែស្តុករបស់អ្នក' : 'Review account sessions and stock changes.'}
        </p>
      </header>

      <div className="grid min-w-0 gap-3 rounded-md border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-[#121212] sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-semibold">
          <span className="block">{isKm ? 'ប្រភេទកំណត់ហេតុ' : 'Audit type'}</span>
          <select
            value={auditSection}
            onChange={(event) => setAuditSection(event.target.value as AuditSection)}
            className="min-h-11 w-full min-w-0 border border-gray-300 bg-white px-3 text-sm dark:border-white/15 dark:bg-[#080808]"
          >
            <option value="all">{isKm ? 'ទាំងអស់' : 'All'}</option>
            <option value="sessions">{isKm ? 'សកម្មភាពចូលគណនី' : 'Account sessions'}</option>
            <option value="stock">{isKm ? 'ប្រវត្តិកែប្រែស្តុក' : 'Stock adjustments'}</option>
          </select>
        </label>

        <label className="min-w-0 space-y-1 text-sm font-semibold">
          <span className="block">{isKm ? 'រយៈពេល' : 'Period'}</span>
          <select
            value={auditDays}
            onChange={(event) => setAuditDays(event.target.value as AuditDays)}
            className="min-h-11 w-full min-w-0 border border-gray-300 bg-white px-3 text-sm dark:border-white/15 dark:bg-[#080808]"
          >
            <option value="all">{isKm ? 'ទាំងអស់' : 'All time'}</option>
            <option value="today">{isKm ? 'ថ្ងៃនេះ' : 'Today'}</option>
            <option value="7">{isKm ? '៧ ថ្ងៃចុងក្រោយ' : 'Last 7 days'}</option>
            <option value="30">{isKm ? '៣០ ថ្ងៃចុងក្រោយ' : 'Last 30 days'}</option>
          </select>
        </label>
      </div>

      <div className="grid min-w-0 gap-4">
        {(auditSection === 'all' || auditSection === 'sessions') && (
          <MerchantPanel kind="sessions" dayFilter={auditDays} />
        )}
        {(auditSection === 'all' || auditSection === 'stock') && (
          <MerchantPanel kind="stock" dayFilter={auditDays} />
        )}
      </div>
    </div>
  );
}
