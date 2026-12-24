'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { loginTelegramMiniApp } from '@/lib/telegramMiniAppAuth';

interface Props {
  storeId: string;
  storeName: string;
  locale: string;
  children: ReactNode;
}

export default function TelegramAuthGate({
  storeId,
  storeName,
  locale,
  children,
}: Props) {
  const enabled =
    process.env.NEXT_PUBLIC_TELEGRAM_MINI_APP_LOGIN === 'true';

  const isKm = locale === 'km';

  const activeStoreId = useCustomerAuthStore(s => s.activeStoreId);
  const customer = useCustomerAuthStore(s => s.customerInfo);
  const sessionReady = useCustomerAuthStore(s => s.sessionReady);

  const [mode, setMode] = useState<
    'checking' | 'browser' | 'telegram'
  >('checking');

  const [error, setError] = useState(false);
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const detect = () => {
      const launch =
        /[#?&]tgWebApp(?:Data|Platform|Version|StartParam)=/
          .test(location.hash + location.search);

      let remembered = false;

      try {
        remembered =
          sessionStorage.getItem('amatak-telegram') === '1';
      } catch {}

      const telegram = Boolean(
        launch ||
        remembered ||
        window.Telegram?.WebApp?.initData
      );

      setMode(telegram ? 'telegram' : 'browser');
    };

    window.addEventListener('amatak-telegram-ready', detect);

    detect();

    const timer = window.setInterval(detect, 250);
    const timeout = window.setTimeout(() => {
      window.clearInterval(timer);
    }, 15000);

    return () => {
      window.removeEventListener('amatak-telegram-ready', detect);
      window.clearInterval(timer);
      window.clearTimeout(timeout);
    };
  }, [enabled]);

  useEffect(() => {
    if (
      !enabled ||
      mode !== 'telegram' ||
      !sessionReady ||
      activeStoreId !== storeId ||
      customer?.merchantTelegramCustomer === true
    ) return;

    let stopped = false;
    const deadline = Date.now() + 12000;

    let timer: number | undefined;
    let started = false;

    const authenticate = () => {
      if (stopped || started) return;

      const initData = window.Telegram?.WebApp?.initData;

      if (!initData) {
        if (Date.now() >= deadline) {
          window.clearInterval(timer);
          setError(true);
        }
        return;
      }

      started = true;
      window.clearInterval(timer);
      window.removeEventListener(
        'amatak-telegram-ready', authenticate
      );

      if (attempted.current === storeId) {
        setError(true);
        return;
      }

      attempted.current = storeId;

      void loginTelegramMiniApp(storeId, initData)
        .then(user => {
          if (stopped) return;

          const state = useCustomerAuthStore.getState();

          if (
            state.activeStoreId === storeId &&
            state.customerInfo?.merchantTelegramCustomer !== true
          ) {
            state.setCustomerInfo(user);
          }
        })
        .catch(() => {
          if (!stopped) setError(true);
        });
    };

    timer = window.setInterval(authenticate, 200);

    window.addEventListener(
      'amatak-telegram-ready', authenticate
    );

    authenticate();

    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener(
        'amatak-telegram-ready', authenticate
      );
    };
  }, [
    enabled,
    mode,
    sessionReady,
    activeStoreId,
    storeId,
    customer,
  ]);

  if (!enabled || mode === 'browser') {
    return <>{children}</>;
  }

  if (
    mode === 'telegram' &&
    sessionReady &&
    activeStoreId === storeId &&
    customer?.storeId === storeId &&
    customer?.merchantTelegramCustomer === true
  ) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-white dark:bg-neutral-950 px-6">
      <div className="w-full max-w-sm text-center space-y-5">
        {!error && (
          <div className="mx-auto size-10 rounded-full border-4 border-sky-100 border-t-sky-500 animate-spin" />
        )}

        <h1 className="text-xl font-semibold">
          {storeName}
        </h1>

        <p className="text-sm text-neutral-500">
          {error
            ? isKm
              ? 'សូមបិទ និងបើកកម្មវិធី Telegram Mini App ម្តងទៀត។'
              : 'Please close and reopen the Telegram Mini App.'
            : isKm
              ? 'កំពុងផ្ទៀងផ្ទាត់គណនី Telegram របស់អ្នក...'
              : 'Signing in with your Telegram account...'}
        </p>
      </div>
    </div>
  );
}
