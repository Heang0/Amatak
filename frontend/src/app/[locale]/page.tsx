import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Box,
  Check,
  CreditCard,
  Layers3,
  LockKeyhole,
  PackageCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { FadeIn } from '@/components/ui/FadeIn';
import { Navbar } from '@/components/ui/Navbar';
import PricingSection from '@/components/ui/PricingSection';
import FAQSection from '@/components/ui/FAQSection';
import ContactForm from '@/components/ui/ContactForm';

const DashboardPreview = ({ isKm }: { isKm: boolean }) => (
  <div className="relative mx-auto w-full max-w-5xl">
    <div className="absolute -inset-12 -z-10 rounded-full bg-[#e84c3d]/10 blur-3xl" />
    <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_32px_90px_-35px_rgba(15,23,42,0.35)] dark:border-white/10 dark:bg-[#111318]">
      <div className="flex h-12 items-center gap-2 border-b border-slate-200 px-5 dark:border-white/10">
        <div className="h-2.5 w-2.5 rounded-full bg-rose-400" />
        <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
        <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        <div className="mx-auto h-6 w-40 rounded-md bg-slate-100 dark:bg-white/[0.06]" />
      </div>
      <div className="grid min-h-[430px] grid-cols-[68px_1fr] md:grid-cols-[190px_1fr]">
        <aside className="border-r border-slate-200 bg-slate-50 p-3 md:p-5 dark:border-white/10 dark:bg-white/[0.025]">
          <img src="/logo/logo-website.png" alt="Amatak" className="mx-auto h-8 w-8 object-contain md:mx-0 md:h-9 md:w-auto" />
          <div className="mt-8 space-y-3">
            {[
              [BarChart3, isKm ? 'ទិដ្ឋភាព' : 'Overview'],
              [ShoppingBag, isKm ? 'ការបញ្ជាទិញ' : 'Orders'],
              [PackageCheck, isKm ? 'ផលិតផល' : 'Products'],
              [Users, isKm ? 'អតិថិជន' : 'Customers'],
            ].map(([Icon, label], index) => (
              <div key={String(label)} className={`flex items-center gap-3 rounded-lg px-2 py-2.5 text-xs font-semibold ${index === 0 ? 'bg-[#e84c3d] text-white' : 'text-slate-500 dark:text-slate-400'}`}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">{label as string}</span>
              </div>
            ))}
          </div>
        </aside>
        <main className="p-4 md:p-7">
          <div className="flex items-center justify-between">
            <div>
              <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
              <div className="mt-3 h-6 w-36 rounded bg-slate-900/90 dark:bg-white/90" />
            </div>
            <div className="h-9 w-9 rounded-full bg-slate-100 ring-4 ring-slate-50 dark:bg-white/10 dark:ring-white/[0.03]" />
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [isKm ? 'ចំណូល' : 'Revenue', '$12,840', '+18.2%', BarChart3],
              [isKm ? 'ការបញ្ជាទិញ' : 'Orders', '384', '+12.4%', ShoppingBag],
              [isKm ? 'ផលិតផល' : 'Products', '126', '+8', Box],
              [isKm ? 'អតិថិជន' : 'Customers', '2,180', '+22%', Users],
            ].map(([label, value, change, Icon]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 p-3 md:p-4 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <span className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">{label as string}</span>
                  <Icon className="h-4 w-4 text-[#e84c3d]" />
                </div>
                <div className="mt-3 text-lg font-bold text-slate-900 md:text-xl dark:text-white">{value as string}</div>
                <div className="mt-1 text-[10px] font-semibold text-emerald-600">{change as string}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
              <div className="h-3 w-28 rounded bg-slate-200 dark:bg-white/10" />
              <div className="mt-5 flex h-28 items-end gap-2">
                {[35, 52, 43, 68, 58, 82, 74, 92, 78, 100].map((height, index) => (
                  <div key={index} className="flex-1 rounded-t-sm bg-[#e84c3d]/80" style={{ height: `${height}%`, opacity: 0.45 + index * 0.05 }} />
                ))}
              </div>
            </div>
            <div className="hidden rounded-xl border border-slate-200 p-4 lg:block dark:border-white/10">
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
              <div className="mx-auto mt-5 aspect-square w-28 rounded-full border-[18px] border-[#e84c3d]/85 border-r-slate-100 dark:border-r-white/10" />
            </div>
          </div>
        </main>
      </div>
    </div>
  </div>
);

const StorefrontPhoneDemo = ({ isKm }: { isKm: boolean }) => (
  <div className="relative mx-auto w-[230px] max-w-[78vw] rounded-[42px] border-[8px] border-slate-950 bg-slate-950 p-[3px] shadow-[0_38px_90px_-28px_rgba(15,23,42,0.72)] sm:w-[270px]">
    <div className="pointer-events-none absolute inset-y-16 -left-[10px] h-16 w-[3px] rounded-l-full bg-slate-800" />
    <div className="pointer-events-none absolute inset-y-28 -right-[10px] h-20 w-[3px] rounded-r-full bg-slate-800" />
    <div className="absolute left-1/2 top-[9px] z-20 flex h-[22px] w-[94px] -translate-x-1/2 items-center justify-end rounded-full bg-slate-950 px-2.5">
      <div className="h-1.5 w-1.5 rounded-full bg-slate-700 ring-1 ring-slate-600" />
    </div>
    <div className="overflow-hidden rounded-[32px] bg-white">
      <div className="flex h-9 items-end justify-between px-5 pb-1.5 text-[8px] font-bold text-slate-950">
        <span>9:41</span>
        <div className="flex items-center gap-1">
          <div className="h-1.5 w-3 rounded-sm border border-slate-950" />
          <div className="h-2 w-2 rounded-full border border-slate-950" />
        </div>
      </div>
      <div className="px-3 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[8px] font-semibold text-slate-400">{isKm ? 'សូមស្វាគមន៍មកកាន់' : 'Welcome to'}</div>
            <div className="mt-0.5 text-xs font-bold text-slate-900">Amatak Store</div>
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100">
            <ShoppingBag className="h-3.5 w-3.5 text-slate-700" />
          </div>
        </div>
        <div className="mt-3 overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 p-3 text-white">
          <div className="text-[8px] font-semibold text-white/70">{isKm ? 'ថ្មី' : 'New collection'}</div>
          <div className="mt-1 text-sm font-bold leading-4">{isKm ? 'រចនាប័ទ្មសម្រាប់ថ្ងៃនេះ' : 'Style for every day'}</div>
          <div className="mt-3 h-5 w-16 rounded-md bg-white text-center text-[8px] font-bold leading-5 text-slate-900">
            {isKm ? 'ទិញឥឡូវ' : 'Shop now'}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          {['All', 'New', 'Sale'].map((tab, index) => (
            <div key={tab} className={`rounded-full px-2.5 py-1 text-[8px] font-bold ${index === 0 ? 'bg-[#e84c3d] text-white' : 'bg-slate-100 text-slate-500'}`}>
              {tab}
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            ['bg-[#ddd7ce]', '$48'],
            ['bg-[#b9c4ca]', '$36'],
          ].map(([color, price], index) => (
            <div key={price} className="overflow-hidden rounded-lg border border-slate-100">
              <div className={`h-[92px] sm:h-[108px] ${color}`} />
              <div className="p-2">
                <div className="h-2 w-16 rounded bg-slate-200" />
                <div className="mt-1.5 text-[9px] font-bold text-slate-900">{price}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-around border-t border-slate-100 pt-2 text-slate-400">
          <Store className="h-3.5 w-3.5 text-[#e84c3d]" />
          <Box className="h-3.5 w-3.5" />
          <ShoppingBag className="h-3.5 w-3.5" />
          <Users className="h-3.5 w-3.5" />
        </div>
      </div>
      <div className="mx-auto mb-1.5 h-1 w-24 rounded-full bg-slate-950/80" />
    </div>
  </div>
);

export default function Index() {
  const t = useTranslations('Index');
  const locale = useLocale();
  const isKm = locale === 'km';

  const features = [
    {
      icon: Store,
      title: isKm ? 'ហាងរបស់អ្នកក្នុងរយៈពេលតែមួយ' : 'Your storefront, ready to sell',
      text: isKm ? 'បង្កើតទំព័រផលិតផល និងម៉ាកហាងរបស់អ្នកដោយមិនចាំបាច់សរសេរកូដ។' : 'Create a polished storefront and product catalog without technical work.',
    },
    {
      icon: PackageCheck,
      title: isKm ? 'ស្តុក និងការបញ្ជាទិញច្បាស់លាស់' : 'Clear inventory and orders',
      text: isKm ? 'គ្រប់គ្រងស្តុក ការបញ្ជាទិញ និងអតិថិជននៅកន្លែងតែមួយ។' : 'Manage stock, fulfillment, and customers from one focused workspace.',
    },
    {
      icon: CreditCard,
      title: isKm ? 'ទូទាត់ក្នុងស្រុកបានភ្លាមៗ' : 'Payments built for Cambodia',
      text: isKm ? 'ភ្ជាប់ KHQR និង Bakong ដើម្បីធ្វើឱ្យការទូទាត់មានភាពរលូន។' : 'Accept local payments through KHQR and Bakong with automatic order updates.',
    },
  ];

  return (
    <div className="min-h-screen overflow-hidden bg-white text-slate-950 dark:bg-[#090a0c] dark:text-white">
      <Navbar />

      <main>
        <section className="relative pt-32 sm:pt-36">
          <div className="absolute inset-x-0 top-0 h-[650px] bg-[radial-gradient(circle_at_50%_0%,rgba(232,76,61,0.10),transparent_58%)]" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <FadeIn>
              <div className="mx-auto max-w-4xl text-center">
                <h1 className="text-balance text-[44px] font-bold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-[76px]">
                  {isKm ? 'បង្កើត ហាង លក់ និងកសាងអាជីវកម្មតែម្តង' : 'Build, sell, and grow'}
                  <span className="block text-[#e84c3d]">{isKm ? 'នៅក្នុងប្រព័ន្ធតែមួយ' : 'from one workspace.'}</span>
                </h1>
                <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl dark:text-slate-300">
                  {isKm
                    ? 'Amatak ជួយអ្នកលក់គ្រប់គ្រងហាង ផលិតផល ស្តុក ការបញ្ជាទិញ និងការទូទាត់ដោយងាយស្រួល។'
                    : 'Amatak gives merchants a professional storefront and one simple place to manage products, inventory, orders, customers, and payments.'}
                </p>
                <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link href="/register" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#e84c3d] px-6 text-sm font-bold text-white shadow-[0_12px_30px_-12px_rgba(232,76,61,0.8)] transition hover:-translate-y-0.5 hover:bg-[#d94335] sm:w-auto">
                    {isKm ? 'ចាប់ផ្តើមប្រើប្រាស់' : 'Start for free'}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a href="#platform" className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 sm:w-auto dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]">
                    {isKm ? 'មើលប្រព័ន្ធរបស់យើង' : 'Explore the platform'}
                  </a>
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.12} className="mt-16 sm:mt-20">
              <DashboardPreview isKm={isKm} />
            </FadeIn>

            <FadeIn delay={0.18} className="mt-20">
              <div className="grid items-center gap-10 overflow-hidden rounded-[32px] border border-slate-200 bg-slate-50 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_0.8fr] lg:px-14 dark:border-white/10 dark:bg-white/[0.025]">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#e84c3d]">
                    {isKm ? 'មើលដោយឃើញតាមទូរស័ព្ទ' : 'See it on mobile'}
                  </p>
                  <h2 className="mt-4 max-w-xl text-3xl font-bold tracking-tight sm:text-5xl">
                    {isKm ? 'ហាងរបស់អ្នកមើលល្អនៅលើទូរស័ព្ទ' : 'A storefront that feels native on every phone'}
                  </h2>
                  <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-300">
                    {isKm
                      ? 'អតិថិជនរុករក ផលិតផល និងបញ្ជាទិញបានយ៉ាងងាយស្រួលពីទូរស័ព្ទរបស់ពួកគេ។'
                      : 'Customers can browse products, view details, and complete purchases comfortably from their phone.'}
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    {(isKm ? ['ការរុករករហ័ស', 'ទិញងាយ', 'សមស្របទូរស័ព្ទ'] : ['Fast browsing', 'Simple checkout', 'Mobile-first']).map((item) => (
                      <span key={item} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex min-w-0 justify-center pb-2 lg:justify-end">
                  <StorefrontPhoneDemo isKm={isKm} />
                </div>
              </div>
            </FadeIn>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-6 lg:px-8">
          <div className="grid gap-4 border-y border-slate-200 py-7 sm:grid-cols-3 dark:border-white/10">
            {[
              [isKm ? 'ហាង និងផ្ទាំងគ្រប់គ្រង' : 'Storefront + admin', <Store className="h-5 w-5" />],
              [isKm ? 'KHQR និង Bakong' : 'KHQR + Bakong', <CreditCard className="h-5 w-5" />],
              [isKm ? 'Telegram ការជូនដំណឹង' : 'Telegram notifications', <Layers3 className="h-5 w-5" />],
            ].map(([label, icon]) => (
              <div key={String(label)} className="flex items-center justify-center gap-3 text-sm font-bold text-slate-700 dark:text-slate-200">
                <span className="text-[#e84c3d]">{icon}</span>
                {label as string}
              </div>
            ))}
          </div>
        </section>

        <section id="platform" className="bg-slate-50 py-24 dark:bg-white/[0.025]">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <FadeIn>
              <div className="max-w-2xl">
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#e84c3d]">{isKm ? 'មុខងារសំខាន់' : 'Built for daily operations'}</p>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                  {isKm ? 'អ្វីដែលអ្នកត្រូវការ ដើម្បីលក់បានលឿនជាងមុន' : 'Everything you need to run commerce'}
                </h2>
              </div>
            </FadeIn>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {features.map((feature, index) => (
                <FadeIn key={feature.title} delay={index * 0.08} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#111318]">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e84c3d]/10 text-[#e84c3d]">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-6 text-xl font-bold">{feature.title}</h3>
                  <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{feature.text}</p>
                </FadeIn>
              ))}
            </div>
          </div>
        </section>

        <section id="services" className="py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <div className="grid items-center gap-14 lg:grid-cols-2">
              <FadeIn>
                <div className="rounded-[28px] border border-slate-200 bg-slate-950 p-7 text-white shadow-2xl dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-400">{isKm ? 'របាយការណ៍ថ្ងៃនេះ' : 'Today’s overview'}</p>
                      <p className="mt-2 text-3xl font-bold">$2,480</p>
                    </div>
                    <BarChart3 className="h-8 w-8 text-[#e84c3d]" />
                  </div>
                  <div className="mt-10 flex h-44 items-end gap-3">
                    {[32, 46, 38, 62, 54, 74, 88, 68, 92, 78].map((height, index) => (
                      <div key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-[#e84c3d]/30 to-[#e84c3d]" style={{ height: `${height}%` }} />
                    ))}
                  </div>
                </div>
              </FadeIn>
              <FadeIn delay={0.1}>
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#e84c3d]">{isKm ? 'ទិដ្ឋភាពរបស់អ្នក' : 'One clear view'}</p>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{isKm ? 'ទិន្នន័យច្បាស់ សម្រេចចិត្តរហ័ស' : 'Better decisions from clearer data'}</h2>
                <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">
                  {isKm ? 'តាមដានការលក់ ការបញ្ជាទិញ និងផលិតផលដែលលក់ដាច់ដោយការរបាយការណ៍សាមញ្ញ។' : 'Track sales, orders, and top products with practical reports that help you act quickly.'}
                </p>
                <ul className="mt-8 space-y-4">
                  {(isKm
                    ? ['របាយការណ៍លក់ និងការបញ្ជាទិញ', 'ការគ្រប់គ្រងស្តុក និងតាមដានផលិតផល', 'ព័ត៌មានអតិថិជននៅកន្លែងតែមួយ']
                    : ['Sales and order reporting', 'Inventory and product tracking', 'Customer information in one place']
                  ).map((item) => (
                    <li key={item} className="flex items-center gap-3 font-semibold">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"><Check className="h-4 w-4" /></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </FadeIn>
            </div>
          </div>
        </section>

        <section id="about" className="border-y border-slate-200 py-20 dark:border-white/10">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 md:grid-cols-3 lg:px-8">
            {[
              [Layers3, isKm ? 'តែឆាប់បង្កើត' : 'Launch quickly', isKm ? 'កំណត់ហាង និងផលិតផលដោយរបៀបសាមញ្ញ។' : 'Set up your store and products without custom development.'],
              [LockKeyhole, isKm ? 'អាជ្ញាសិទ្ធិច្បាស់' : 'Secure by default', isKm ? 'គ្រប់គ្រងការចូល និងទិន្នន័យរបស់ហាងដោយសុវត្ថិភាព។' : 'Protect accounts and business data with controlled access.'],
              [Users, isKm ? 'សម្រួលការលក់ជាក្រុម' : 'Built for teams', isKm ? 'គាំទ្រអ្នកគ្រប់គ្រងហាង និងអ្នកលក់ច្រើន។' : 'Give teams the tools they need with clear responsibilities.'],
            ].map(([Icon, title, text]) => (
              <div key={String(title)} className="text-center">
                <Icon className="mx-auto h-7 w-7 text-[#e84c3d]" />
                <h3 className="mt-5 text-lg font-bold">{title as string}</h3>
                <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{text as string}</p>
              </div>
            ))}
          </div>
        </section>

        <PricingSection isKm={isKm} />
        <FAQSection isKm={isKm} />

        <section id="contact" className="bg-slate-50 py-24 dark:bg-white/[0.025]">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
            <FadeIn>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#e84c3d]">{isKm ? 'ទំនាក់ទំនង' : 'Talk to us'}</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{isKm ? 'តើយើងអាចជួយអ្វីដែរ?' : 'How can we help?'}</h2>
              <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">
                {isKm ? 'ទាក់ទងក្រុម Amatak សម្រាប់សំណួរ ការបញ្ចាក់គម្រោង ឬការជួយចាប់ផ្តើម។' : 'Contact the Amatak team for setup help, plan questions, or a quick product walkthrough.'}
              </p>
              <div className="mt-8 space-y-3 text-sm font-semibold">
                <p>support@amatak.com</p>
                <p>096 392 5127</p>
                <a href="https://t.me/Emma_Heang" target="_blank" rel="noopener noreferrer" className="inline-block text-[#e84c3d]">@Emma_Heang</a>
              </div>
            </FadeIn>
            <FadeIn delay={0.1} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9 dark:border-white/10 dark:bg-[#111318]">
              <ContactForm isKm={isKm} />
            </FadeIn>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-white/10 dark:bg-[#090a0c]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-10 sm:px-6 md:flex-row lg:px-8">
          <Link href="/" className="opacity-90 hover:opacity-100"><img src="/logo/logo-website.png" alt="Amatak" className="h-9 w-auto" /></Link>
          <div className="flex flex-wrap justify-center gap-6 text-sm font-semibold text-slate-500 dark:text-slate-400">
            <a href="#platform" className="hover:text-[#e84c3d]">{isKm ? 'មុខងារ' : 'Platform'}</a>
            <a href="#pricing" className="hover:text-[#e84c3d]">{isKm ? 'តម្លៃ' : 'Pricing'}</a>
            <a href="#contact" className="hover:text-[#e84c3d]">{isKm ? 'ទំនាក់ទំនង' : 'Contact'}</a>
          </div>
          <p className="text-center text-sm text-slate-400 md:text-right">© {new Date().getFullYear()} Amatak.</p>
        </div>
      </footer>
    </div>
  );
}
