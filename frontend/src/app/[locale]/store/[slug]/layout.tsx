import StoreTheme from '@/components/store/StoreTheme';
import StoreBottomNav from '@/components/store/StoreBottomNav';
import StoreTopNav from '@/components/store/StoreTopNav';
import CartDrawer from '@/components/store/CartDrawer';
import StoreSplashScreen from '@/components/store/StoreSplashScreen';
import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getPublicStore, getPublicCategories } from '@/lib/server/publicStore';

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const store = await getPublicStore(slug);
  if (!store) {
    return {
      title: 'Store Not Found',
    };
  }

  const description = locale === 'km'
    ? `ទិញទំនិញអនឡាញនៅហាង ${store.name}។ ស្វែងរកទំនិញដែលមានគុណភាពជាច្រើនប្រភេទ។`
    : `Shop online at ${store.name}. Discover a wide collection of quality products.`;

  const storeLogo = store.branding?.logoUrl || store.logo || '/logo/logo-website.png';
  const favicon = store.branding?.logoUrl || store.logo || '/logo/favicon.ico';

  return {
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

export default async function StorefrontLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;
  const store = await getPublicStore(slug);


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

  const splashKey = `splash_shown_${slug}`;
  const hasSeenSplash = (await cookies()).get(splashKey)?.value === '1';

  return (
    <StoreTheme saved={themeStyle} color={store.branding?.primaryColor}>

      {/* App-like Splash Screen on first visit */}
      <StoreSplashScreen
        storeName={store.name}
        storeLogo={store.branding?.logoUrl}
        primaryColor={primaryColor}
        themeStyle={themeStyle}
        slug={slug}
        hasSeenSplash={hasSeenSplash}
      />

      {/* Sleek App Top Bar */}
      <StoreTopNav storeId={store._id} categories={await getPublicCategories(store._id)} storeName={store.name} storeLogo={store.branding?.logoUrl} primaryColor={primaryColor} slug={slug} locale={locale} initialThemeStyle={themeStyle} />

      {/* Content Area */}
      <main className="w-full pb-8 md:pb-12 min-h-[calc(100vh-180px)]">
        {children}
      </main>

      {/* Powered By Footer */}
      <footer className="w-full py-6 md:py-8 bg-[#F8F9FA] dark:bg-[#0A0A0A] text-center border-t border-gray-100 dark:border-gray-800 pb-28 md:pb-8 flex flex-col items-center justify-center">
        <div className="skin-contact hidden w-full flex-wrap items-center justify-between gap-4 px-4 pb-6 mb-5 border-b border-current/10 text-left">
          <div className="flex items-center gap-3">
            {store.branding?.logoUrl && <img className="size-12 object-contain" src={store.branding.logoUrl} alt="" />}
            <strong className="text-lg">{store.name}</strong>
          </div>
          <address className="text-sm not-italic">
            {store.contact?.phone && <a className="block underline" href={'tel:' + store.contact.phone}>{store.contact.phone}</a>}
            {store.contact?.address}
          </address>
        </div>
        <a href={process.env.NEXT_PUBLIC_BASE_URL || 'http://amatak-kh.site'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors group">
          <span>{locale === 'km' ? 'ដំណើរការដោយ' : 'Powered by'}</span>
          <img src="/logo/logo-website.png" alt="Amatak Logo" className="h-5 sm:h-6 object-contain grayscale group-hover:grayscale-0 transition-all duration-300 opacity-80 group-hover:opacity-100" />
        </a>
      </footer>

      {/* Bottom Navigation (Mobile Only) */}
      <StoreBottomNav storeId={store._id} locale={locale} primaryColor={primaryColor} slug={slug} initialThemeStyle={themeStyle} />

      {/* Cart Drawer */}
      <CartDrawer primaryColor={primaryColor} themeStyle={themeStyle} />
    </StoreTheme>
  );
}
