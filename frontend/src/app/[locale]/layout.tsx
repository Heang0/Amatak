import {NextIntlClientProvider} from 'next-intl';
import {getMessages} from 'next-intl/server';
import { Outfit, Kantumruy_Pro } from "next/font/google";
import '../globals.css';

const outfit = Outfit({ subsets: ["latin"], display: 'swap' });
const kantumruy = Kantumruy_Pro({ 
  subsets: ["khmer"], 
  display: 'swap',
  variable: '--font-kantumruy'
});

import { Viewport } from 'next';

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://amatak-kh.site'),
  title: 'Amatak | អមតៈ - Your Ultimate Online Shopping Platform',
  description: 'Amatak is the ultimate multi-vendor e-commerce platform in Cambodia. Manage sales, inventory, and customers with seamless KHQR and Telegram integration.',
  icons: {
    icon: '/logo/favicon.ico',
    apple: '/logo/logo-website.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};
 
export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  const messages = await getMessages();
 
  // Select the font based on the locale
  const fontClass = locale === 'km' ? `${kantumruy.className} ${kantumruy.variable} lang-km` : `${outfit.className} ${kantumruy.variable}`;

  return (
    <div id="app-root" className={fontClass}>
      <NextIntlClientProvider messages={messages}>
        {children}
      </NextIntlClientProvider>
    </div>
  );
}
