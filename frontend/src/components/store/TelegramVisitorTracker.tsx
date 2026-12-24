"use client";

import { useEffect } from "react";

export default function TelegramVisitorTracker({
  storeId,
}: {
  storeId: string;
}) {
  useEffect(() => {
    if (!storeId) return;

    let stopped = false;
    let attempts = 0;

    const timer = window.setInterval(() => {
      if (stopped) return;

      attempts++;

      const initData = window.Telegram?.WebApp?.initData;

      if (!initData) {
        if (attempts >= 40) {
          window.clearInterval(timer);
        }
        return;
      }

      window.clearInterval(timer);

      const bytes = new TextEncoder().encode(initData);

      const encoded = btoa(
        Array.from(bytes, (byte) =>
          String.fromCharCode(byte)
        ).join("")
      )
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");

      fetch(
        `/api/telegram-visitors/${encodeURIComponent(storeId)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            initData: encoded,
          }),
          cache: "no-store",
        }
      ).catch(() => {
        // Visitor tracking must never interrupt shopping.
      });
    }, 500);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [storeId]);

  return null;
}
