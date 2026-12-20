import { ReactNode } from 'react';
import "./globals.css";

import { ThemeProvider } from "@/components/ThemeProvider";
import TelegramMiniAppBridge from "@/components/store/TelegramMiniAppBridge";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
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
