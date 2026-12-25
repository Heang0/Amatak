'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, RefreshCw, Smartphone, Unplug } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { storeUrl as buildStoreUrl } from '@/lib/hooks/useBaseDomain';

const sharedBotUsername = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot').replace(/^@/, '');
const apiBase = () => process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

type BotStatus = {
  connected: boolean;
  username: string | null;
  botUrl: string | null;
  miniAppUrl: string | null;
};

export default function TelegramMiniAppCard({
  storeId,
  token,
  storeName,
  slug,
  logoUrl,
  customDomain,
  baseDomain,
  km,
}: {
  storeId: string;
  token: string;
  storeName: string;
  slug: string;
  logoUrl?: string;
  customDomain?: string;
  baseDomain: string;
  km: boolean;
}) {
  const [copiedField, setCopiedField] = useState<'url' | 'bot' | 'own' | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const miniAppUrl = customDomain
    ? `https://${customDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : buildStoreUrl(baseDomain, slug);

  const sharedBotLink = `https://t.me/${sharedBotUsername}?start=store_${encodeURIComponent(slug)}`;

  useEffect(() => {
    let active = true;
    fetch(`${apiBase()}/api/stores/${storeId}/telegram-bot`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setBotStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storeId, token]);

  const copyText = (value: string, field: 'url' | 'bot' | 'own') => {
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleConnectBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botTokenInput.trim()) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${apiBase()}/api/stores/${storeId}/telegram-bot`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ botToken: botTokenInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to connect bot');
      setBotStatus(data);
      setBotTokenInput('');
      setSuccess(
        km
          ? `បានភ្ជាប់ @${data.username} រួចរាល់! Menu Button & /start ដំណើរការហើយ។`
          : `Connected @${data.username}! Menu Button and /start are now active.`
      );
    } catch (err: any) {
      setError(err.message || (km ? 'មិនអាចភ្ជាប់ Bot បានទេ' : 'Failed to connect bot'));
    } finally {
      setBusy(false);
    }
  };

  const handleSyncBot = async () => {
    if (busy) return;

    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(
        `${apiBase()}/api/stores/${storeId}/telegram-bot/sync`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(20000),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to sync Mini App');
      }

      setBotStatus(data);

      setSuccess(
        km
          ? 'បានធ្វើបច្ចុប្បន្នភាព Mini App រួចរាល់!'
          : 'Mini App menu updated successfully!'
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : (km ? 'មិនអាចធ្វើបច្ចុប្បន្នភាព Mini App បានទេ' : 'Failed to sync Mini App')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectBot = async () => {
    if (!confirm(km ? 'ផ្តាច់ Telegram Bot របស់ហាងនេះមែនទេ?' : 'Disconnect this store Telegram bot?')) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${apiBase()}/api/stores/${storeId}/telegram-bot`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to disconnect bot');
      setBotStatus(data);
      setSuccess(km ? 'បានផ្តាច់ Bot រួចរាល់។' : 'Bot disconnected.');
    } catch (err: any) {
      setError(err.message || (km ? 'មិនអាចផ្តាច់ Bot បានទេ' : 'Failed to disconnect bot'));
    } finally {
      setBusy(false);
    }
  };

  const activeQrLink = botStatus?.connected && botStatus.botUrl ? botStatus.botUrl : sharedBotLink;

  return (
    <div className="space-y-5 rounded-md border border-slate-200 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.03] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={storeName}
              className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover dark:border-white/15"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white dark:bg-white dark:text-slate-900">
              {(storeName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Smartphone size={15} className="shrink-0 text-[#F97316]" />
              <span>{km ? 'Telegram Mini App របស់ហាង' : 'Store Telegram Mini App'}</span>
            </h4>
            <p className="truncate text-xs text-slate-500 dark:text-gray-400">
              {km
                ? `អតិថិជនអាចទិញទំនិញពី ${storeName} ផ្ទាល់នៅក្នុង Telegram`
                : `Customers can shop ${storeName} directly inside Telegram`}
            </p>
          </div>
        </div>

        <a
          href="https://t.me/BotFather"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
        >
          <span>{km ? 'បើក @BotFather' : 'Open @BotFather'}</span>
          <ExternalLink size={12} />
        </a>
      </div>

      {/* Option 1: Separate Store Bot (Token + Auto Webhook & Menu Button) */}
      <div className="space-y-4 rounded-md border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121212]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {km ? '១. ភ្ជាប់ Bot ដាច់ដោយឡែករបស់ហាង (បង្ហាញឈ្មោះ & ឡូហ្គោហាង)' : '1. Connect Your Own Separate Bot (Store Name & Logo)'}
          </p>
          {botStatus?.connected ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              @{botStatus.username}
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {km ? 'ណែនាំ' : 'Recommended'}
            </span>
          )}
        </div>

        {error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            {success}
          </p>
        )}

        {botStatus?.connected && botStatus.botUrl ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs text-slate-600 dark:text-gray-300">
                {km
                  ? `Bot របស់អ្នកត្រូវបានភ្ជាប់រួចរាល់។ ពេលអតិថិជនចុច Start ឬ Menu Button វានឹងបើកហាង ${storeName} ភ្លាម!`
                  : `Your separate bot is connected. Tapping Start or the Menu Button opens ${storeName} inside Telegram.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={botStatus.botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-slate-900"
                >
                  <span>{km ? `បើក @${botStatus.username}` : `Open @${botStatus.username}`}</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  onClick={() => copyText(botStatus.botUrl!, 'own')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
                >
                  {copiedField === 'own' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedField === 'own' ? (km ? 'បានចម្លង!' : 'Copied!') : (km ? 'ចម្លងតំណ Bot' : 'Copy Bot Link')}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSyncBot}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#F97316] px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  {busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                  <span>{km ? 'ធ្វើបច្ចុប្បន្នភាព Mini App' : 'Sync Mini App'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisconnectBot}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300"
                >
                  <Unplug size={13} />
                  <span>{km ? 'ផ្តាច់' : 'Disconnect'}</span>
                </button>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-md border border-slate-200 bg-white p-2.5">
              <QRCodeSVG value={activeQrLink} size={84} level="M" />
              <span className="text-[10px] font-medium text-slate-500">
                {km ? 'ស្កេនបើកហាង' : 'Scan to open'}
              </span>
            </div>
          </div>
        ) : (
          <>
            <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-gray-300">
              <li>
                {km ? (
                  <>បើក <strong>@BotFather</strong> → ផ្ញើ <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-white/10">/newbot</code> ដាក់ឈ្មោះហាងអ្នក និងផ្ញើ <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-white/10">/setuserpic</code> ដើម្បីដាក់ឡូហ្គោហាង។</>
                ) : (
                  <>Open <strong>@BotFather</strong> → send <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-white/10">/newbot</code> with your store name, then <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-white/10">/setuserpic</code> to upload your store logo.</>
                )}
              </li>
              <li>
                {km ? (
                  <>ចម្លង <strong>Bot Token</strong> ដែល @BotFather ផ្ញើមក រួចបិទភ្ជាប់ខាងក្រោម ហើយចុច <strong>ភ្ជាប់ Bot</strong> (ប្រព័ន្ធនឹងកំណត់ Menu Button & /start ដោយស្វ័យប្រវត្តិ)។</>
                ) : (
                  <>Paste the <strong>Bot Token</strong> from @BotFather below and click <strong>Connect Bot</strong> — Amatak sets up the Menu Button and <code className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-white/10">/start</code> automatically.</>
                )}
              </li>
            </ol>

            <form onSubmit={handleConnectBot} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="password"
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                placeholder="1234567890:AAH..."
                autoComplete="off"
                className="w-full flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-[#F97316] dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
              />
              <button
                type="submit"
                disabled={busy || !botTokenInput.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-slate-900"
              >
                {busy && <Loader2 size={13} className="animate-spin" />}
                <span>{km ? 'ភ្ជាប់ Bot' : 'Connect Bot'}</span>
              </button>
            </form>
          </>
        )}

        <div className="border-t border-slate-100 pt-3 dark:border-white/10">
          <p className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-gray-400">
            {km ? 'តំណ Mini App របស់ហាង (សម្រាប់ Menu Button):' : 'Direct Store Mini App URL:'}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={miniAppUrl}
              className="w-full flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-700 outline-none dark:border-white/10 dark:bg-white/5 dark:text-gray-300"
            />
            <button
              type="button"
              onClick={() => copyText(miniAppUrl, 'url')}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
            >
              {copiedField === 'url' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedField === 'url' ? (km ? 'បានចម្លង!' : 'Copied!') : (km ? 'ចម្លង' : 'Copy')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Option 2: Instant Shared Bot Link (Zero Setup) */}
      <div className="flex flex-col gap-4 rounded-md border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121212] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            {km ? '២. តំណបើកលឿនតាម Amatak Bot (មិនបាច់តម្លើង)' : '2. Quick Link via Amatak Bot (Zero Setup)'}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={sharedBotLink}
              className="w-full flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
            />
            <button
              type="button"
              onClick={() => copyText(sharedBotLink, 'bot')}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
            >
              {copiedField === 'bot' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedField === 'bot' ? (km ? 'បានចម្លង!' : 'Copied!') : (km ? 'ចម្លងតំណ' : 'Copy Link')}</span>
            </button>
          </div>
        </div>

        {!botStatus?.connected && (
          <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-md border border-slate-200 bg-white p-2.5">
            <QRCodeSVG value={sharedBotLink} size={84} level="M" />
            <span className="text-[10px] font-medium text-slate-500">
              {km ? 'ស្កេនបើកក្នុង Telegram' : 'Scan in Telegram'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
