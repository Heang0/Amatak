import { ReactNode } from 'react';
import "./globals.css";

import { ThemeProvider } from "@/components/ThemeProvider";
import TelegramMiniAppBridge from "@/components/store/TelegramMiniAppBridge";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="dns-prefetch" href="https://telegram.org" />
        <link rel="preconnect" href="https://telegram.org" />
      </head>
      <body className="antialiased">
        <TelegramMiniAppBridge />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
