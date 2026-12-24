"use client";

import Script from "next/script";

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
  return (
    <Script
      src="https://telegram.org/js/telegram-web-app.js"
      strategy="afterInteractive"
      onReady={() => {
        const app = window.Telegram?.WebApp;

        if (app?.initData) {
          try {
            sessionStorage.setItem("amatak-telegram", "1");
          } catch {}

          app.ready();
          app.expand();
        }

        window.dispatchEvent(
          new Event("amatak-telegram-ready")
        );
      }}
    />
  );
}