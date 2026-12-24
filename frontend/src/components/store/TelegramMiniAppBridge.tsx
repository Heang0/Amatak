"use client";

import Script from "next/script";
import { useEffect, useState } from "react";

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        ready: () => void;
        expand: () => void;
        openLink?: (
          url: string,
          options?: { try_instant_view?: boolean },
        ) => void;
      };
    };
  }
}

export default function TelegramMiniAppBridge() {
  const [inTelegram, setInTelegram] = useState(false);
  useEffect(() => {
    const launch = /[#?&]tgWebApp(?:Data|Platform|Version|StartParam)=/.test(
      location.hash + location.search,
    );
    if (launch || window.Telegram?.WebApp) setInTelegram(true);
    try {
      if (launch) sessionStorage.setItem("amatak-telegram", "1");
      else if (sessionStorage.getItem("amatak-telegram")) setInTelegram(true);
    } catch {
      /* Storage is optional in embedded browsers. */
    }
  }, []);

  if (!inTelegram) return null;
  return (
    <Script
      src="https://telegram.org/js/telegram-web-app.js"
      strategy="afterInteractive"
      onReady={() => {
        window.Telegram?.WebApp?.ready();
        window.Telegram?.WebApp?.expand();
      }}
    />
  );
}
