import { Suspense, type ComponentProps } from 'react';
import CheckoutStoreProvider from "@/components/store/CheckoutStoreProvider";
import TelegramVisitorTracker from "@/components/store/TelegramVisitorTracker";
import StoreTheme from '@/components/store/StoreTheme';
import StoreApp from '@/components/store/StoreApp';
import { ArrowUpRight, MapPin, Phone } from 'lucide-react';
import { socialUrl, storeSocials } from '@/lib/storeSocials';
import StoreBottomNav from '@/components/store/StoreBottomNav';
import StoreTopNav from '@/components/store/StoreTopNav';
import CartDrawer from '@/components/store/CartDrawer';
import StoreSplashScreen from '@/components/store/StoreSplashScreen';
import StoreScope from '@/components/store/StoreScope';
import TelegramAuthGate from '@/components/store/TelegramAuthGate';
import { Metadata } from 'next';
import { lookupPublicStore, getPublicCategories } from '@/lib/server/publicStore';
import StoreRetry from '@/components/store/StoreRetry';

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const { store, status } = await lookupPublicStore(slug);
  if (!store) {
    return {
      title: status === 404 ? 'Store Not Found' : 'Store temporarily unavailable',
    };
  }

  const description = locale === 'km'
    ? `ទិញទំនិញអនឡាញនៅហាង ${store.name}។ ស្វែងរកទំនិញដែលមានគុណភាពជាច្រើនប្រភេទ។`
    : `Shop online at ${store.name}. Discover a wide collection of quality products.`;

  const storeLogo = store.branding?.logoUrl || store.logo || '/logo/logo-website.png';
  const favicon = store.branding?.logoUrl || store.logo || '/logo/favicon.ico';

  return {
    manifest: `/api/store-app/${encodeURIComponent(slug)}?lang=${locale}`,
    title: {
      default: store.name,
      template: `%s | ${store.name}`,
    },
    description: description,
    icons: {
      icon: favicon,
      apple: storeLogo,
      shortcut: favicon,
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: store.name,
    },
    openGraph: {
      title: store.name,
      description: description,
      images: store.branding?.logoUrl ? [{ url: store.branding.logoUrl }] : [],
    },
  };
}


async function AsyncStoreTopNav(
  props: Omit<ComponentProps<typeof StoreTopNav>, 'categories'>
) {
  const categories = await getPublicCategories(props.storeId);
  return <StoreTopNav {...props} categories={categories} />;
}
async function StorefrontContent({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;
  const { store, status } = await lookupPublicStore(slug);
  if (status === 503) {
    const km = locale === 'km';
    return (
      <main className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <h1 className="text-2xl font-bold">{km ? 'ហាងមិនទាន់អាចបើកបានទេ' : 'Store temporarily unavailable'}</h1>
          <p className="my-4">{km ? 'សូមរង់ចាំបន្តិច រួចសាកល្បងម្ដងទៀត។' : 'Please wait a moment and try again.'}</p>
          <StoreRetry label={km ? 'សាកល្បងម្ដងទៀត' : 'Try again'} />
        </div>
      </main>
    );
  }


  if (!store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">Store Not Found</h1>
          <p className="mt-2 text-gray-600">The store you are looking for does not exist.</p>
        </div>
      </div>
    );
  }

  const primaryColor = store.branding?.primaryColor || '#E84C3D';

  const themeStyle = store.branding?.themeStyle || 'fashion-editorial';
  const socialLinks = storeSocials.map(({ key, label, domain }) => ({
    label, href: socialUrl(store.contact?.[key], domain),
  })).filter(link => link.href);

  return (
    <StoreTheme saved={themeStyle} color={store.branding?.primaryColor}>
      <StoreScope storeId={store._id} />
      <TelegramAuthGate
        storeId={store._id}
        storeName={store.name}
        locale={locale}
      >
      <TelegramVisitorTracker storeId={store._id} />
      <StoreApp locale={locale} />

      {/* App-like Splash Screen on first visit */}
      <StoreSplashScreen
        storeName={store.name}
        storeLogo={store.branding?.logoUrl}
        primaryColor={primaryColor}
        themeStyle={themeStyle}
        slug={slug}
        hasSeenSplash={false}
      />

      {/* Sleek App Top Bar */}
      <Suspense fallback={<div className="h-16 border-b border-gray-100 dark:border-gray-800" aria-hidden="true" />}>
        <AsyncStoreTopNav
          storeId={store._id}
          storeName={store.name}
          storeLogo={store.branding?.logoUrl}
          primaryColor={primaryColor}
          slug={slug}
          locale={locale}
          initialThemeStyle={themeStyle}
        />
      </Suspense>

      {/* Content Area */}
      <main className="w-full pb-8 md:pb-12 min-h-[calc(100vh-180px)] lg:w-[68%] lg:mx-auto">
        <CheckoutStoreProvider
  store={{
    _id: store._id,
    name: store.name,
    deliverySettings: store.deliverySettings,
    plan: {
      planId: {
        price: store.plan?.planId?.price,
      },
    },
    branding: {
      primaryColor: store.branding?.primaryColor,
      themeStyle: store.branding?.themeStyle,
    },
  }}
>
  {children}
</CheckoutStoreProvider>
      </main>

      {/* Powered By Footer */}
      <footer className="w-full py-6 md:py-8 bg-[#F8F9FA] dark:bg-[#0A0A0A] text-center border-t border-gray-100 dark:border-gray-800 pb-28 md:pb-8 flex flex-col items-center justify-center">
        <div className="skin-contact hidden w-full flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-8 pb-5 mb-5 border-b border-[var(--line)] text-left [overflow-wrap:anywhere]">
          <div className="flex min-w-0 items-center gap-3">
            {store.branding?.logoUrl && <img className="size-12 shrink-0 rounded-xl border border-[var(--line)] bg-[var(--paper)] object-contain" src={store.branding.logoUrl} alt="" />}
            <strong className="text-lg font-semibold">{store.name}</strong>
          </div>
          {(store.contact?.phone || store.contact?.address) && (
            <address className="min-w-0 space-y-2 text-sm leading-6 not-italic">
              {store.contact.phone && <a className="flex items-center gap-3 font-medium hover:underline underline-offset-4" href={'tel:' + store.contact.phone}>
                <Phone size={16} aria-hidden="true" className="shrink-0 text-[var(--skin-accent)]" />
                {store.contact.phone}
              </a>}
              {store.contact.address && <p className="flex items-start gap-3">
                <MapPin size={16} aria-hidden="true" className="mt-1 shrink-0 text-[var(--skin-accent)]" />
                {store.contact.address}
              </p>}
            </address>
          )}
        </div>
        {socialLinks.length > 0 && (
          <nav aria-label={locale === 'km' ? 'បណ្ដាញសង្គម' : 'Social links'} className="mb-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
            {socialLinks.map(({ label, href }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                {label}<ArrowUpRight size={15} aria-hidden="true" className="text-[var(--skin-accent,currentColor)]" />
              </a>
            ))}
          </nav>
        )}
        <a href={process.env.NEXT_PUBLIC_BASE_URL || 'https://amatak-kh.site'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors group">
          <span>{locale === 'km' ? 'ដំណើរការដោយ' : 'Powered by'}</span>
          <img src="/logo/logo-website.png" alt="Amatak Logo" className="h-5 sm:h-6 object-contain grayscale group-hover:grayscale-0 transition-all duration-300 opacity-80 group-hover:opacity-100" />
        </a>
      </footer>

      {/* Bottom Navigation (Mobile Only) */}
      <StoreBottomNav storeId={store._id} locale={locale} primaryColor={primaryColor} slug={slug} initialThemeStyle={themeStyle} />

      {/* Cart Drawer */}
      <CartDrawer primaryColor={primaryColor} themeStyle={themeStyle} />
    </TelegramAuthGate>
    </StoreTheme>
  );
}


export default function StorefrontLayout(props: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  return (
    <Suspense fallback={
      <div
        role="status"
        aria-label="Loading store"
        className="min-h-[100dvh] flex items-center justify-center bg-white dark:bg-neutral-950"
      >
        <div className="size-9 rounded-full border-4 border-orange-100 border-t-[#F97316] animate-spin" />
      </div>
    }>
      <StorefrontContent {...props} />
    </Suspense>
  );
}
