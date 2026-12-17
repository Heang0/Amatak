import { ReactNode } from 'react';
import Script from 'next/script';
import "./globals.css";

import { ThemeProvider } from "@/components/ThemeProvider";
import TelegramMiniAppBridge from "@/components/store/TelegramMiniAppBridge";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <TelegramMiniAppBridge />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
