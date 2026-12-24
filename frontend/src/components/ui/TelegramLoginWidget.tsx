'use client';

import TelegramIcon from '@/components/ui/TelegramIcon';
import { startSocialLogin } from '@/lib/startSocialLogin';

import { StoreThemeContext } from '@/lib/hooks/useResolvedThemeStyle';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useContext, useEffect, useRef, useState } from 'react';
import { Loader2, X, ExternalLink } from 'lucide-react';
import { createPortal } from 'react-dom';

interface TelegramWidgetProps {
  botUsername?: string;
  onAuth: (user: { _id: string; token: string; name: string; role: string; email?: string }) => void;
  isKm?: boolean;
}

export default function TelegramLoginWidget({ botUsername, onAuth, isKm }: TelegramWidgetProps) {
  const skin = useContext(StoreThemeContext) === 'skincare-clean';
  const storeId = useCustomerAuthStore(state => state.activeStoreId);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = useRef(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [deepLink, setDeepLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const verificationSession = useRef<{
    sessionId: string;
    storeId: string;
    browserKey: string;
  } | null>(null);

  const verifyCode = async () => {
    const session = verificationSession.current;
    if (!session || verifying) return;

    if (!/^[0-9]{8}$/.test(verificationCode)) {
      setVerificationError('Enter the 8-digit verification code.');
      return;
    }

    setVerifying(true);
    setVerificationError('');

    try {
      const response = await fetch(
        `/api/auth/telegram/session/${session.sessionId}/verify`,
        {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'X-Amatak-Browser-Key': session.browserKey,
            'X-Amatak-Store-Id': session.storeId
          },
          body: JSON.stringify({
            storeId: session.storeId,
            verificationCode
          }),
          signal: AbortSignal.timeout(10000)
        }
      );

      const data = await response.json();

      if (!active.current ||
          verificationSession.current !== session) return;

      if (response.ok &&
          data.status === 'authenticated' &&
          data.user) {
        if (useCustomerAuthStore.getState().activeStoreId !== session.storeId) return;

        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
        }

        pollIntervalRef.current = null;
        verificationSession.current = null;
        setVerificationCode('');
        setIsWaiting(false);
        onAuth(data.user);
        return;
      }

      setVerificationError(
        response.status === 404 || response.status === 429
          ? 'Session expired or attempt limit reached. Please start again.'
          : 'Incorrect code or Telegram confirmation incomplete.'
      );
    } catch {
      setVerificationError('Unable to verify. Please try again.');
    } finally {
      if (active.current) setVerifying(false);
    }
  };

  const verificationForm = (
    <div className="mt-4 space-y-3">
      <label className="block text-sm font-medium">
        {isKm ? 'លេខកូដផ្ទៀងផ្ទាត់' : 'Verification code'}
      </label>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={8}
        value={verificationCode}
        onChange={event =>
          setVerificationCode(event.target.value.replace(/\D/g, ''))
        }
        placeholder="00000000"
        aria-label="Telegram verification code"
        className="w-full rounded-lg border bg-transparent px-3 py-3 text-center text-xl tracking-widest"
      />
      {verificationError && (
        <p role="alert" className="text-xs text-red-500">
          {verificationError}
        </p>
      )}
      <button
        type="button"
        onClick={verifyCode}
        disabled={verifying || verificationCode.length !== 8}
        className="w-full rounded-lg bg-[#229ED9] py-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        {verifying ? 'Verifying...' : isKm ? 'ផ្ទៀងផ្ទាត់' : 'Verify & Continue'}
      </button>
    </div>
  );
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const activeBotUsername = botUsername || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot';

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    };
  }, []);

  const handleDirectLogin = async () => {
    const requestStoreId = storeId;
    if (!requestStoreId) {
      setError(isKm ? 'ហាងកំពុងផ្ទុក។ សូមព្យាយាមម្ដងទៀត។' : 'The storefront is still loading. Please try again.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const browserKey = Array.from(
        crypto.getRandomValues(new Uint8Array(32)),
        byte => byte.toString(16).padStart(2, '0')
      ).join('');

      const res = await startSocialLogin(
        'telegram/session',
        JSON.stringify({
          storeId: requestStoreId,
          browserKey
        })
      );

      const data = await res.json();
      if (!active.current) return;
      if (!res.ok || !data.sessionId) {
        throw new Error(data.message || 'Failed to initialize Telegram login session');
      }

      const sessionLink = data.deepLink || `https://t.me/${activeBotUsername}?start=login_${data.sessionId}`;
      verificationSession.current = {
        sessionId: data.sessionId,
        storeId: requestStoreId,
        browserKey
      };

      setVerificationCode('');
      setVerificationError('');
      setDeepLink(sessionLink);
      setIsWaiting(true);
      setLoading(false);

      // Open Telegram deep link in new window/tab
      window.open(sessionLink, '_blank', 'noopener,noreferrer');

      // Start polling for session authentication
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

      const startTime = Date.now();
      let checking = false;
      const timer = setInterval(async () => {
        if (checking) return;
        // Stop polling after 4 minutes
        if (Date.now() - startTime > 240000) {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setIsWaiting(false);
          setError(isKm ? 'សម័យចូលប្រើប្រាស់បានផុតកំណត់។ សូមសាកល្បងម្ដងទៀត។' : 'Login session timed out. Please try again.');
          return;
        }

        try {
          checking = true;
          const storeQuery = `?storeId=${encodeURIComponent(requestStoreId)}`;
          const checkRes = await fetch(`/api/auth/telegram/session/${data.sessionId}${storeQuery}`, { credentials: 'include', cache: 'no-store', headers: { 'X-Amatak-Browser-Key': browserKey }, signal: AbortSignal.timeout(8000) });
          if (pollIntervalRef.current !== timer) return;
          if ([401, 403, 404, 429].includes(checkRes.status)) {
            clearInterval(timer);
            setIsWaiting(false);
            setError((await checkRes.json().catch(() => null))?.message || 'Telegram login unavailable. Please try again.');
            return;
          }
          if (checkRes.ok) {
            const checkData = await checkRes.json();
            if (checkData.status === 'authenticated' && checkData.user) {
              if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
              setIsWaiting(false);
              if (useCustomerAuthStore.getState().activeStoreId !== requestStoreId) return;
              onAuth(checkData.user);
            }
          }
        } catch {
          // Retry transient network errors.
        } finally {
          checking = false;
        }
      }, 1000);
      pollIntervalRef.current = timer;

    } catch (err) {
      console.error('Telegram session login error:', err);
      setError(err instanceof Error ? err.message : 'Unable to connect with Telegram');
      setLoading(false);
    }
  };

  const handleCloseModal = () => {
    verificationSession.current = null;
    setVerificationCode('');
    setVerificationError('');
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    pollIntervalRef.current = null;
    setIsWaiting(false);
  };

  useEffect(() => {
    const modal = dialog.current;
    if (!skin || !isWaiting || !modal) return;
    modal.showModal();
    return () => modal.close();
  }, [skin, isWaiting]);

  return (
    <>
      <div className="w-full">
        {error && (
          <div className="mb-2 p-2.5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-none border border-red-200 dark:border-red-900/30 text-center">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleDirectLogin}
          disabled={loading}
          className="skin-social-button w-full py-3 px-4 text-xs font-bold uppercase tracking-wider text-center transition-all flex items-center justify-center gap-2.5 bg-[#229ED9] hover:bg-[#1E88E5] text-white rounded-none shadow-2xs active:scale-[0.98] cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-white" />
          ) : (
            <TelegramIcon />
          )}
          <span>{isKm ? 'ចូលគណនីតាមរយៈ Telegram' : 'Continue with Telegram'}</span>
        </button>
      </div>

      {/* Waiting for Telegram Confirmation Modal */}
      {isWaiting && typeof window !== 'undefined' && createPortal(
        skin ? (
          <dialog ref={dialog} onCancel={handleCloseModal} aria-labelledby="telegram-heading"
            className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 text-center text-[var(--ink)] shadow-xl backdrop:bg-black/45 backdrop:backdrop-blur-sm">
            <button type="button" onClick={handleCloseModal} aria-label={isKm ? 'បោះបង់' : 'Cancel'}
              className="absolute right-3 top-3 grid size-10 place-items-center rounded-full hover:bg-[var(--wash)]">
              <X size={18} />
            </button>
            <div className="mx-auto mb-4 grid size-20 place-items-center rounded-full bg-[var(--wash)]">
              <TelegramIcon size={52} />
            </div>
            <h3 id="telegram-heading" className="text-lg font-semibold leading-8">
              {isKm ? 'កំពុងរង់ចាំការបញ្ជាក់' : 'Confirm in Telegram'}
            </h3>
            <p className="mt-2 text-sm leading-6 opacity-75">
              {isKm ? 'ចុចប៊ូតុងខាងក្រោម រួចចុច «Start» ក្នុង Telegram។ បន្ទាប់មកត្រឡប់មកទំព័រនេះវិញ។'
                : 'Open Telegram using the button below, tap Start, then enter the verification code sent by the bot.'}
            </p>
            {verificationForm}
            <a href={deepLink} target="_blank" rel="noopener noreferrer"
              className="skin-cta mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold">
              {isKm ? 'បើកកម្មវិធី Telegram' : 'Open Telegram'} <ExternalLink size={16} />
            </a>
            <button type="button" onClick={handleCloseModal}
              className="mt-3 min-h-12 w-full rounded-xl border border-[var(--line)] text-sm font-medium hover:bg-[var(--wash)]">
              {isKm ? 'បោះបង់' : 'Cancel'}
            </button>
          </dialog>
        ) : <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white dark:bg-[#111318] border border-gray-200 dark:border-white/10 rounded-none shadow-2xl p-6 relative text-center space-y-4">
            
            <button
              onClick={handleCloseModal}
              className="absolute top-4 right-4 text-gray-400 hover:text-black dark:hover:text-white transition-colors"
              title="Cancel"
            >
              <X size={18} />
            </button>

            {/* Telegram Icon with radar ripple */}
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 bg-[#229ED9]/20 rounded-full animate-ping" />
              <div className="w-14 h-14 bg-[#229ED9] text-white rounded-full flex items-center justify-center relative shadow-md">
                <TelegramIcon size={56} />
              </div>
            </div>

            <div>
              <h3 className={`text-base font-bold text-gray-900 dark:text-white ${isKm ? 'font-khmer' : 'uppercase tracking-wider'}`}>
                {isKm ? 'កំពុងរង់ចាំការបញ្ជាក់' : 'Confirm in Telegram'}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">
                {isKm 
                  ? 'សូមបើក Telegram ហើយចុច "Start" ដើម្បីបញ្ចប់ការចូលគណនី។' 
                  : 'Open Telegram, tap Start and enter the verification code below.'}
              </p>
            </div>

            {verificationForm}
            <div className="pt-2 space-y-2">
              <a
                href={deepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-center transition-all flex items-center justify-center gap-2 bg-black hover:bg-neutral-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-black rounded-none shadow-xs"
              >
                <span>{isKm ? 'បើកកម្មវិធី Telegram' : 'Open Telegram'}</span>
                <ExternalLink size={13} />
              </a>

              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full py-2 text-xs font-medium text-gray-500 hover:text-black dark:hover:text-white transition-colors"
              >
                {isKm ? 'បោះបង់' : 'Cancel'}
              </button>
            </div>

          </div>
        </div>,
        document.getElementById('store-dialogs') || document.getElementById('app-root') || document.body
      )}
    </>
  );
}
