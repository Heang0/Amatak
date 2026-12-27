'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, RefreshCw, Bot, ChevronDown, QrCode, Unplug } from 'lucide-react';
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
  const [showQr, setShowQr] = useState(false);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [attempt, retry] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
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
        if (!active) return;
        setUnavailable(!data);
        setBotStatus(data);
      })
      .catch(() => { if (active) { setUnavailable(true); setBotStatus(null); } });
    return () => {
      active = false;
    };
  }, [storeId, token, attempt]);

  const copyText = async (value: string, field: 'url' | 'bot' | 'own') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      window.prompt(km ? 'ចម្លងតំណ' : 'Copy link', value);
      return;
    }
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
    } catch (err) {
      setError((err instanceof Error && err.message) || (km ? 'មិនអាចភ្ជាប់ Bot បានទេ' : 'Failed to connect bot'));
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
    } catch (err) {
      setError((err instanceof Error && err.message) || (km ? 'មិនអាចផ្តាច់ Bot បានទេ' : 'Failed to disconnect bot'));
    } finally {
      setBusy(false);
    }
  };

  const own = botStatus?.connected && botStatus.botUrl;
  const link = own || sharedBotLink;
  const action = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors disabled:opacity-50';
  const secondary = action + ' text-orange-700 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-500/10';
  const primary = action + ' bg-[#F97316] text-white hover:bg-orange-600';

  function linkField(label: string, value: string, field: 'url' | 'bot' | 'own') {
    return (
      <div className="flex min-w-0 items-center gap-1 rounded-lg border border-slate-200 px-1 focus-within:border-orange-500 dark:border-white/15">
        <input aria-label={label} readOnly value={value} onFocus={e => e.target.select()}
          className="min-w-0 flex-1 bg-transparent px-2 py-3 text-sm outline-none" />
        <button type="button" className={secondary} onClick={() => copyText(value, field)}>
          {copiedField === field ? <Check size={16} /> : <Copy size={16} />}
          <span aria-live="polite">{copiedField === field ? (km ? 'បានចម្លង' : 'Copied') : (km ? 'ចម្លង' : 'Copy')}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <section className="space-y-4 pb-5 pt-1">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={storeName}
              className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover dark:border-white/15"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-50 text-sm font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-400">
              {(storeName || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-semibold">Telegram Mini App</h3>
            <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
              {km ? 'ចែករំលែកតំណនេះដើម្បីឱ្យអតិថិជនទិញទំនិញពី ' : 'Share this link so customers can shop at '}{storeName}{km ? ' ក្នុង Telegram។' : ' in Telegram.'}
            </p>
          </div>
        </div>
        {!botStatus && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
          {km ? 'តំណ Bot រួម' : 'Shared bot link'} · @{sharedBotUsername}
        </p>}
        {linkField(km ? 'តំណហាង' : 'Store link', link, own ? 'own' : 'bot')}
        <div className="flex flex-wrap gap-2">
          <a href={link} target="_blank" rel="noopener noreferrer" className={primary}>
            {km ? 'បើកក្នុង Telegram' : 'Open in Telegram'} <ExternalLink size={15} />
          </a>
          <button type="button" className={secondary} aria-expanded={showQr} onClick={() => setShowQr(!showQr)}>
            <QrCode size={17} />{showQr ? (km ? 'លាក់ QR' : 'Hide QR') : (km ? 'បង្ហាញ QR' : 'Show QR')}
          </button>
        </div>
        {showQr && <QRCodeSVG className="mx-auto rounded-lg bg-white p-3" value={link} size={168} level="M" title={storeName} />}
      </section>

      <details className="group py-5 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <Bot size={21} className="shrink-0 text-[#F97316]" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">{km ? 'Bot របស់ហាង' : 'Store bot'}</span>
            <span className="mt-1 block leading-6 text-slate-500 dark:text-slate-400">
              {!botStatus && unavailable ? (km ? 'មិនអាចពិនិត្យការភ្ជាប់បានទេ' : 'Could not check bot status') : !botStatus ? (km ? 'កំពុងពិនិត្យ…' : 'Checking connection…') : own ? '@' + botStatus.username : (km ? 'ប្រើ Bot រួម ឬភ្ជាប់ Bot ដែលមានឈ្មោះ និងឡូហ្គោហាងអ្នក។' : 'Use the shared bot or connect a bot with your store name and logo.')}
            </span>
          </span>
          {own && <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{km ? 'បានភ្ជាប់' : 'Connected'}</span>}
          <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4 space-y-4 sm:pl-8">
        {error && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            {success}
          </p>
        )}
          {unavailable && (
            <button type="button" className={secondary} onClick={() => { setUnavailable(false); retry(n => n + 1); }}>
              <RefreshCw size={15} />{km ? 'ព្យាយាមម្ដងទៀត' : 'Retry connection check'}
            </button>
          )}
          {!botStatus ? null : own ? (
            <div className="flex flex-wrap gap-2">
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className={secondary}>
                @BotFather <ExternalLink size={14} />
              </a>
              <button type="button" disabled={busy} onClick={handleSyncBot} className={primary}>
                  {busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                  <span>{km ? 'ធ្វើបច្ចុប្បន្នភាព Mini App' : 'Sync Mini App'}</span>
                </button>
              <button type="button" disabled={busy} onClick={handleDisconnectBot} className={secondary + ' text-red-600 dark:text-red-400'}>
                  <Unplug size={13} />
                  <span>{km ? 'ផ្តាច់' : 'Disconnect'}</span>
                </button>
            </div>
          ) : (
            <>
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-medium text-orange-700 dark:text-orange-400">
                {km ? 'បើក @BotFather' : 'Open @BotFather'} <ExternalLink size={14} />
              </a>
              <p className="leading-6 text-slate-600 dark:text-slate-300">
                {km ? 'ផ្ញើ /newbot ដើម្បីបង្កើត Bot និង /setuserpic ដើម្បីដាក់ឡូហ្គោ។ បិទភ្ជាប់ Token ខាងក្រោម។' : 'Send /newbot to create your bot, then /setuserpic to add your logo. Paste the token below.'}
              </p>
            <form onSubmit={handleConnectBot} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="password"
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                aria-label={km ? 'Token របស់ Bot' : 'Bot token'} placeholder={km ? 'Token របស់ Bot' : 'Bot token'}
                autoComplete="off"
                className="w-full min-w-0 sm:flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-[#F97316] dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
              />
              <button
                type="submit"
                disabled={busy || !botTokenInput.trim()}
                className={primary}
              >
                {busy && <Loader2 size={13} className="animate-spin" />}
                <span>{km ? 'ភ្ជាប់ Bot' : 'Connect Bot'}</span>
              </button>
            </form>
            </>
          )}
          <div className="space-y-2">
            <span className="font-medium">{km ? 'តំណ Mini App ផ្ទាល់' : 'Direct Mini App URL'}</span>
            {linkField(km ? 'តំណ Mini App ផ្ទាល់' : 'Mini App URL', miniAppUrl, 'url')}
          </div>
          {own && <div className="space-y-2">
            <p className="font-medium">{km ? 'តំណ Bot រួម' : 'Shared bot link'}</p>
            {linkField(km ? 'តំណ Bot រួម' : 'Shared bot link', sharedBotLink, 'bot')}
          </div>}
        </div>
      </details>
    </>
  );
}
