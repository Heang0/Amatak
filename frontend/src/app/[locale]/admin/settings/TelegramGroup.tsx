import { Bell, ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type Group = { groupId: string; name?: string };
type Status = {
  current: Group | null;
  pending: (Group & { requestId: string; expiresAt: string }) | null;
  waitingUntil: string | null;
};
type Action = 'generate' | 'approve' | 'reject' | 'disconnect' | 'test';
const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot';

export default function TelegramGroup({ storeId, token, km, active }: { storeId: string; token: string; km: boolean; active: boolean }) {
  const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/stores/${storeId}/telegram-link`;
  const [status, setStatus] = useState<Status>();
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const sequence = useRef(0);
  const wasActive = useRef(active);
  const current = status?.current;
  const pending = status?.pending;
  const command = '/link@' + bot + ' ' + code;
  const failed = km ? 'មិនអាចផ្ទុកស្ថានភាពបានទេ។' : 'Could not load group status.';

  const refresh = useCallback(async () => {
    const id = ++sequence.current;
    try {
      const response = await fetch(url, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token } });
      if (!response.ok) throw new Error();
      const next: Status = await response.json();
      if (sequence.current !== id) return;
      setStatus(next);
      if (!next.waitingUntil) setCode('');
      setError(previous => previous === failed ? '' : previous);
    } catch {
      if (sequence.current === id) setError(failed);
    }
  }, [url, token, failed]);

  useEffect(() => {
    refresh();
    return () => { sequence.current++; };
  }, [refresh]);

  useEffect(() => {
    const reopened = active && !wasActive.current;
    wasActive.current = active;
    if (reopened && !busy && (status || error)) void refresh();
  }, [active, busy, status, error, refresh]);

  useEffect(() => {
    if (!active || busy || !(status?.waitingUntil || pending)) return;
    const interval = window.setInterval(() => { if (!document.hidden) refresh(); }, 4000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [active, busy, status?.waitingUntil, pending, refresh]);

  async function act(action: Action) {
    if (action === 'disconnect' && !confirm(km ? 'ផ្ដាច់ក្រុម និងបញ្ឈប់ការជូនដំណឹង?' : 'Disconnect this group and stop its alerts?')) return;
    setBusy(true);
    sequence.current++;
    setMessage('');
    setError('');
    try {
      const response = await fetch(action === 'generate' ? url : url + '/' + action, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: pending?.requestId, groupId: current?.groupId }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (action === 'generate') {
        setCopied(false);
        setCode(result.code);
      } else if (result.sent === true) {
        setMessage(km ? 'បានផ្ញើសារសាកល្បង។' : 'Test message sent.');
      } else if (result.sent === false) {
        setError(km ? 'មិនអាចផ្ញើសារបានទេ។ សូមពិនិត្យសិទ្ធិផ្ញើសាររបស់ bot។' : 'Test failed. Check that the bot can send messages in this group.');
      } else {
        setMessage(action === 'reject' ? (km ? 'បានបដិសេធសំណើ។' : 'Request rejected.') : (km ? 'បានផ្ដាច់ក្រុម។' : 'Group disconnected.'));
      }
      window.dispatchEvent(new Event('storeUpdated'));
    } catch {
      setError(km ? 'សូមពិនិត្យស្ថានភាពក្រុម ហើយព្យាយាមម្ដងទៀត។' : 'Check the latest group status and try again. The request may have expired.');
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  function button(action: Action, label: string, style = 'bg-[#F97316] text-white hover:bg-orange-600') {
    return <button type="button" disabled={busy} onClick={() => act(action)}
      className={'min-h-10 rounded-lg px-3 py-2 font-medium disabled:opacity-50 ' + style}>{label}</button>;
  }

  const numberClass = 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-50 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300 font-bold';
  const hint = 'text-gray-600 dark:text-gray-400 leading-6 mt-1';
  // Keep the last status and generated link while switching tabs.
  if (!active) return null;
  return <section className="space-y-4 pt-5 text-sm leading-6">
    <header className="flex items-center gap-3">
      <Bell size={20} className="shrink-0 text-[#F97316]" />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold">{km ? 'ការជូនដំណឹងអំពីការបញ្ជាទិញ' : 'Order alerts'}</h3>
        <p className="mt-1 text-slate-500 dark:text-slate-400">{km ? 'ទទួលសារក្នុងក្រុម Telegram ពេលអតិថិជនបង់ប្រាក់ ឬស្ថានភាពការបញ្ជាទិញផ្លាស់ប្ដូរ។' : 'Get payment and order updates in a private Telegram group.'}</p>
      </div>
    </header>
    <div className="space-y-3 sm:pl-8">
      {!status && !error && <p role="status">{km ? 'កំពុងពិនិត្យ…' : 'Checking connection…'}</p>}
    {current && <>
      <p className="font-semibold text-green-700 dark:text-green-400">✓ {km ? 'បានភ្ជាប់ក្រុម Telegram' : 'Telegram connected'}</p>
      <p className="break-words"><bdi>{current.name}</bdi> <span className="font-mono text-xs">ID {current.groupId}</span></p>
      <div className="flex flex-wrap gap-2">
        {button('test', km ? 'ផ្ញើសារសាកល្បង' : 'Send test')}
        {!pending && !status?.waitingUntil && button('generate', km ? 'ប្ដូរក្រុម' : 'Change group', 'text-orange-700 dark:text-orange-300')}
        {button('disconnect', km ? 'ផ្ដាច់ក្រុម' : 'Disconnect', 'text-red-700 dark:text-red-400')}
      </div>
    </>}
    {pending ? <div className="rounded-xl space-y-3 border border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/30 p-4">
      <strong>{km ? 'ជំហានទី ៤ · ផ្ទៀងផ្ទាត់ក្រុម' : 'Step 4 · Verify your group'}</strong>
      <p className="break-words"><bdi>{pending.name}</bdi> <span className="font-mono text-xs">ID {pending.groupId}</span></p>
      <p>{km ? 'ផ្ទៀងផ្ទាត់លេខ ID ជាមួយសាររបស់ bot ក្នុងក្រុម មុនពេលយល់ព្រម។ Bot នឹងផ្ញើសារសាកល្បង។' : 'Match this ID with the bot’s reply. Approving sends a test message to this group.'}</p>
      <p>{km ? 'ផុតកំណត់នៅម៉ោង ' : 'Expires at '}{new Date(pending.expiresAt).toLocaleTimeString()}</p>
      <div className="flex flex-wrap gap-2">
        {button('approve', current ? (km ? 'យល់ព្រមប្ដូរក្រុម' : 'Approve replacement') : (km ? 'យល់ព្រម' : 'Approve'))}
        {button('reject', km ? 'បដិសេធ' : 'Reject', 'text-red-700 dark:text-red-400')}
      </div>
    </div> : status && (!current || status.waitingUntil) && (
      <details key={status.waitingUntil || 'setup'} open={!!status.waitingUntil} className="group">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 font-semibold text-orange-700 dark:text-orange-400 [&::-webkit-details-marker]:hidden">
          {status.waitingUntil ? (km ? 'កំពុងរង់ចាំការភ្ជាប់ក្រុម' : 'Waiting for group') : (km ? 'ភ្ជាប់ក្រុម Telegram' : 'Connect a group')}
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </summary>
        <ol className="mt-3 space-y-4">
        <li className="flex min-w-0 gap-3 [&>div]:min-w-0">
          <span className={numberClass}>1</span>
          <div>
            <h4 className="font-semibold">{km ? 'បង្កើតក្រុមឯកជន' : 'Create a private group'}</h4>
            <p className={hint}>{km
              ? 'បើក Telegram ជ្រើសរើស New Group បន្ថែមបុគ្គលិកដែលទុកចិត្ត រួចដាក់ឈ្មោះក្រុម។ ប្រើក្រុមឯកជន ព្រោះសារមានព័ត៌មានអតិថិជន។'
              : 'In Telegram, choose New Group, add trusted staff and name the group. Keep it private because alerts include customer details.'}</p>
          </div>
        </li>
        <li className="flex min-w-0 gap-3 [&>div]:min-w-0">
          <span className={numberClass}>2</span>
          <div className="min-w-0">
            <h4 className="font-semibold">{km ? 'បន្ថែម Bot ទៅក្នុងក្រុម' : 'Add the bot to your group'}</h4>
            <p className={hint}>{km ? 'ចុចឈ្មោះក្រុម ជ្រើសរើស Add Members រួចស្វែងរក ' : 'Tap the group name, choose Add Members and search for '}
              <strong className="select-all break-all text-orange-700 dark:text-orange-300">@{bot}</strong>.
              {km ? ' អនុញ្ញាតឱ្យ Bot ផ្ញើសារជាសមាជិកធម្មតា។' : ' Allow it to send messages as a regular member.'}</p>
          </div>
        </li>
        <li className="flex min-w-0 gap-3 [&>div]:min-w-0">
          <span className={numberClass}>3</span>
          <div className="min-w-0 space-y-2">
            <h4 className="font-semibold">{km ? 'ផ្ញើពាក្យបញ្ជាទៅក្នុងក្រុម' : 'Send the command in the group'}</h4>
            <p className={hint}>{km
              ? 'បង្កើតកូដ ចម្លងពាក្យបញ្ជាទាំងមូល រួចផ្ញើទៅក្នុងក្រុមក្នុងរយៈពេល ១០ នាទី។'
              : 'Generate a code, copy the entire command and send it in your group within 10 minutes.'}</p>
            {code && <div className="flex flex-wrap items-center gap-3 bg-orange-50 dark:bg-orange-950/40 p-3">
              <code className="min-w-0 select-all break-all text-xs sm:text-sm">{command}</code>
              <button type="button" className="bg-[#F97316] text-white hover:bg-orange-600 px-3 py-2 font-semibold rounded-xl" onClick={async () => {
                try { await navigator.clipboard.writeText(command); setCopied(true); }
                catch { window.prompt(km ? 'ចម្លងពាក្យបញ្ជា' : 'Copy command', command); }
              }}>{copied ? (km ? '✓ បានចម្លង' : '✓ Copied') : (km ? 'ចម្លងពាក្យបញ្ជា' : 'Copy command')}</button>
            </div>}
            {status.waitingUntil && <p role="status" className="text-orange-700 dark:text-orange-300">
              {km ? 'រង់ចាំសារពីក្រុមរហូតដល់ម៉ោង ' : 'Waiting for the group until '}{new Date(status.waitingUntil).toLocaleTimeString()}
            </p>}
            {button('generate', status.waitingUntil ? (km ? 'បង្កើតកូដថ្មី' : 'Replace code') : (km ? 'បង្កើតកូដភ្ជាប់' : 'Generate code'),
              code ? 'text-orange-700 dark:text-orange-300 underline' : 'bg-[#F97316] text-white hover:bg-orange-600')}
          </div>
        </li>
        <li className="flex min-w-0 gap-3 [&>div]:min-w-0">
          <span className={numberClass}>4</span>
          <div>
            <h4 className="font-semibold">{km ? 'ត្រឡប់មកទីនេះដើម្បីយល់ព្រម' : 'Return here to approve'}</h4>
            <p className={hint}>{km
              ? 'ផ្ទៀងផ្ទាត់ឈ្មោះក្រុម និងលេខ ID ជាមួយសាររបស់ Bot រួចចុច «យល់ព្រម»។ បន្ទាប់មកពិនិត្យសារសាកល្បងក្នុងក្រុម។'
              : 'Check the group name and match its ID with the bot’s reply. Click Approve, then look for a test message in your group.'}</p>
          </div>
        </li>
      </ol>
      </details>
    )}
    {busy && <p role="status">{km ? 'កំពុងដំណើរការ…' : 'Working…'}</p>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="text-red-700 dark:text-red-400">{error} <button type="button" className="underline rounded-xl" onClick={refresh}>{km ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}</button></p>}
    </div>
  </section>;
}
