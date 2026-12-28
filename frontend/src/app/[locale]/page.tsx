'use client';

import TelegramIcon from '@/components/ui/TelegramIcon';
import { StoreDemo } from '@/components/ui/StoreDemo';
import { useLocale } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Box,
  Check,
  CreditCard,
  Layers3,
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

const DashboardPreview = ({ isKm }: { isKm: boolean }) => {
  const [active, setActive] = useState(0);
  const sections = [
    {
      label: isKm ? 'ទិដ្ឋភាព' : 'Overview',
      cards: [
        [isKm ? 'ចំណូល' : 'Revenue', '$12,840', '+18.2%', BarChart3],
        [isKm ? 'ការបញ្ជាទិញ' : 'Orders', '384', '+12.4%', ShoppingBag],
        [isKm ? 'ផលិតផល' : 'Products', '126', '+8', Box],
        [isKm ? 'អតិថិជន' : 'Customers', '2,180', '+22%', Users],
      ],
    },
    {
      label: isKm ? 'ការបញ្ជាទិញ' : 'Orders',
      cards: [
        [isKm ? 'ថ្ងៃនេះ' : 'Today', '18', '+6', ShoppingBag],
        [isKm ? 'កំពុងដំណើរការ' : 'Processing', '42', '11', PackageCheck],
        [isKm ? 'បានដឹកជញ្ជូន' : 'Delivered', '284', '74%', Check],
        [isKm ? 'ត្រូវទូទាត់' : 'To pay', '$1,240', '8', CreditCard],
      ],
    },
    {
      label: isKm ? 'ផលិតផល' : 'Products',
      cards: [
        [isKm ? 'ផលិតផលសរុប' : 'Total products', '126', '+8', Box],
        [isKm ? 'កំពុងលក់' : 'Active', '118', '94%', PackageCheck],
        [isKm ? 'ស្តុកតិច' : 'Low stock', '12', '!', Layers3],
        [isKm ? 'អស់ស្តុក' : 'Out of stock', '8', '!', ShoppingBag],
      ],
    },
    {
      label: isKm ? 'អតិថិជន' : 'Customers',
      cards: [
        [isKm ? 'អតិថិជនសរុប' : 'Total customers', '2,180', '+22%', Users],
        [isKm ? 'ថ្មី' : 'New', '86', '+14', Users],
        [isKm ? 'កំពុងសកម្ម' : 'Active', '1,426', '65%', Check],
        [isKm ? 'ត្រឡប់មកវិញ' : 'Returning', '754', '35%', BarChart3],
      ],
    },
  ];

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="absolute -inset-12 -z-10 rounded-full bg-[#F97316]/10 blur-3xl" />
      <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_32px_90px_-35px_rgba(15,23,42,0.35)] dark:border-white/10 dark:bg-[#111318]">
        <div className="flex h-12 items-center gap-2 border-b border-slate-200 px-5 dark:border-white/10">
          <div className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <div className="mx-auto h-6 w-40 rounded-md bg-slate-100 dark:bg-white/[0.06]" />
        </div>
        <div className="grid min-h-[430px] grid-cols-[68px_1fr] md:grid-cols-[190px_1fr]">
          <aside className="border-r border-slate-200 bg-slate-50 p-3 md:p-5 dark:border-white/10 dark:bg-white/[0.025]">
            <img src="/logo/Amatak-icon-orange.svg" alt={isKm ? 'អមតៈ' : 'Amatak'} className="mx-auto h-8 w-8 object-contain md:mx-0 md:h-9 md:w-auto" />
            <div className="mt-8 space-y-3">
              {[
                [BarChart3, isKm ? 'ទិដ្ឋភាព' : 'Overview'],
                [ShoppingBag, isKm ? 'ការបញ្ជាទិញ' : 'Orders'],
                [PackageCheck, isKm ? 'ផលិតផល' : 'Products'],
                [Users, isKm ? 'អតិថិជន' : 'Customers'],
              ].map(([Icon, label], index) => (
                <button
                  key={String(label)}
                  type="button"
                  onClick={() => setActive(index)}
                  aria-pressed={active === index}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-xs font-semibold transition-colors ${active === index ? 'bg-[#F97316] text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white'}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden md:inline">{label as string}</span>
                </button>
              ))}
            </div>
          </aside>
          <main className="p-4 md:p-7">
            <div className="flex items-center justify-between">
              <div>
                <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
                <div className="mt-3 text-lg font-bold text-slate-900 md:text-xl dark:text-white">{sections[active].label}</div>
              </div>
              <div className="h-9 w-9 rounded-full bg-slate-100 ring-4 ring-slate-50 dark:bg-white/10 dark:ring-white/[0.03]" />
            </div>
            <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {sections[active].cards.map(([label, value, change, Icon]) => (
                <div key={String(label)} className="rounded-xl border border-slate-200 p-3 md:p-4 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">{label as string}</span>
                    <Icon className="h-4 w-4 text-[#F97316]" />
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
                    <div key={index} className="flex-1 rounded-t-sm bg-[#F97316]/80" style={{ height: `${height}%`, opacity: 0.45 + index * 0.05 }} />
                  ))}
                </div>
              </div>
              <div className="hidden rounded-xl border border-slate-200 p-4 lg:block dark:border-white/10">
                <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
                <div className="mx-auto mt-5 aspect-square w-28 rounded-full border-[18px] border-[#F97316]/85 border-r-slate-100 dark:border-r-white/10" />
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

const StorefrontPhoneDemo = ({ isKm }: { isKm: boolean }) => (
  <div className="relative mx-auto w-[350px] max-w-[78vw] rounded-[42px] border-[8px] border-slate-950 bg-slate-950 p-[3px] shadow-[0_38px_90px_-28px_rgba(15,23,42,0.72)]">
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
      <StoreDemo
        title={isKm ? 'Jong Sart - ហាង' : 'Jong Sart live storefront'}
        src={isKm ? '/jong-sart' : '/en/jong-sart'}
      />
      <a href={isKm ? "/jong-sart" : "/en/jong-sart"} target="_blank" rel="noopener noreferrer"
        className="flex items-center justify-center gap-1 py-2 text-xs font-semibold text-slate-700 hover:underline">
        amatak-kh.site/jong-sart <ArrowRight size={13} />
      </a>
      <div className="mx-auto mb-1.5 h-1 w-24 rounded-full bg-slate-950/80" />
    </div>
  </div>
);

export default function Index() {
  const locale = useLocale();
  const isKm = locale === 'km';
  const bot = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot').replace(/^@/, '');
  const features = [
    {
      icon: Store,
      title: isKm ? 'ហាងរបស់អ្នកក្នុងរយៈពេលតែមួយ' : 'Your storefront, ready to sell',
      text: isKm ? 'បង្កើតវេបសាយសម្រាប់ផលិតផល និងកសាងម៉ាកហាងរបស់អ្នកដោយងាយស្រួល។' : 'Create a polished storefront and product catalog for your business.',
    },
    {
      icon: PackageCheck,
      title: isKm ? 'ស្តុក និងការបញ្ជាទិញច្បាស់លាស់' : 'Clear inventory and orders',
      text: isKm ? 'គ្រប់គ្រងស្តុក ការបញ្ជាទិញ និងអតិថិជននៅកន្លែងតែមួយ។' : 'Manage stock, fulfillment, and customers from one focused workspace.',
    },
    {
      icon: CreditCard,
      title: isKm ? 'ទូទាត់ក្នុងស្រុកបានភ្លាមៗ' : 'Payments built for Cambodia',
      text: isKm ? 'ភ្ជាប់ KHQR និង ABA ដើម្បីធ្វើឱ្យការទូទាត់មានភាពរលូន។' : 'Accept local payments through KHQR and ABA with automatic order updates.',
    },
    {
      icon: Layers3,
      title: isKm ? 'រចនាប័ទ្មហាង ៣ ជម្រើស' : 'Three storefront designs',
      text: isKm ? 'ជ្រើសរើស Fashion Editorial, Soft Rounded ឬ Skincare Clean ហើយបន្ថែមឡូហ្គោរបស់អ្នក។' : 'Choose Fashion Editorial, Soft Rounded or Skincare Clean and add your logo.',
    },
    {
      icon: ShoppingBag,
      title: isKm ? 'ការបញ្ចុះតម្លៃ' : 'Run promotions',
      text: isKm ? 'កំណត់ការបញ្ចុះតម្លៃ និងតាមដានការលក់។' : 'Set discounts and track how your offers perform.',
    },
    {
      icon: Users,
      title: isKm ? 'បើកហាងបានរហ័ស' : 'Make repeat visits easy',
      text: isKm ? 'អតិថិជនអាចបន្ថែមហាងទៅអេក្រង់ដើមទូរសព្ទ។' : 'Customers can add your storefront to their phone’s home screen.',
    },
  ];

  return (
    <div className="min-h-screen overflow-hidden bg-white text-slate-950 dark:bg-[#090a0c] dark:text-white">
      <Navbar />

      <main>
        <section className="relative pt-32 sm:pt-36">
          <div className="absolute inset-x-0 top-0 h-[650px] bg-[radial-gradient(circle_at_50%_0%,rgba(249,115,22,0.10),transparent_58%)]" />
          <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <FadeIn>
              <div className="mx-auto max-w-4xl text-center">
                <h1 className="text-balance text-4xl font-bold leading-[1.4] sm:text-5xl lg:text-6xl">
                  {isKm ? "បង្កើត Website និង Telegram Mini App" : "Your website and Telegram Mini App"}
                  <span className="block text-[#F97316]">{isKm ? "ដោយឥតគិតថ្លៃ" : "Start for free"}</span>
                </h1>
                <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl dark:text-slate-300">
                  {isKm
                    ? "ដាក់ផលិតផលម្ដង លក់បានទាំងលើគេហទំព័រ និងក្នុង Telegram។ ភ្ជាប់ក្រុម Telegram ដើម្បីទទួលការបញ្ជាទិញដោយឥតគិតថ្លៃ។ គម្រោងបង់ប្រាក់អាចទទួលប្រាក់តាម KHQR បាន។"
                    : "List products once. Sell on the web and in Telegram. Connect a Telegram group to receive orders for free, or upgrade to accept KHQR payments."}
                </p>
                <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link href={isKm ? "/register" : "/en/register"} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] px-6 text-sm font-bold text-white shadow-[0_12px_30px_-12px_rgba(249,115,22,0.8)] transition hover:-translate-y-0.5 hover:bg-[#EA580C] sm:w-auto">
                    {isKm ? "បង្កើតហាងឥតគិតថ្លៃ" : "Create a free store"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a href="#telegram" className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 sm:w-auto dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]">
                    {isKm ? "មើលហាងគំរូ" : "Explore the demo"}
                  </a>
                </div>
              </div>
            </FadeIn>

            <div id="telegram" className="mt-14 scroll-mt-24">
              <div className="grid items-center gap-10 overflow-hidden rounded-[32px] border border-slate-200 bg-slate-50 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_0.8fr] lg:px-14 dark:border-white/10 dark:bg-white/[0.025]">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F97316]">
                    Telegram Mini App
                  </p>
                  <h2 className="mt-4 max-w-xl text-3xl font-bold tracking-tight sm:text-5xl">
                    {isKm ? "បង្កើត Telegram Bot សម្រាប់ហាងរបស់អ្នក" : "Let customers shop right in Telegram"}
                  </h2>
                  <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-300">
                    {isKm
                      ? "អតិថិជនអាចចូលមើលទំនិញ និងបញ្ជាទិញបានដោយផ្ទាល់តាម Telegram Bot របស់ហាងអ្នក។ រាល់ពេលមានការបញ្ជាទិញថ្មី អ្នកនឹងទទួលបានសារជូនដំណឹងក្នុងក្រុម Telegram ដែលអ្នកបានភ្ជាប់ជាមួយហាង។"
                      : "Share a link or QR code. Customers can browse, add products to their cart and place orders without leaving Telegram."}
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    {(isKm ? ["តំណហាង", "QR កូដ", "Bot ផ្ទាល់ខ្លួន"] : ["Store link", "QR code", "Custom bot"]).map((item) => (
                      <span key={item} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
                        {item}
                      </span>
                    ))}
                  </div>
                  <a href={'https://t.me/' + bot + '?start=store_jong-sart'} target="_blank" rel="noopener noreferrer" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-slate-950 px-5 font-semibold text-white dark:bg-white dark:text-slate-950">
                    <TelegramIcon />{isKm ? 'សាកល្បង Mini App' : 'Try it in Telegram'}<ArrowRight size={16} />
                  </a>
                  <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{isKm ? 'ចុច Start រួចបើកហាង Jong Sart។' : 'Tap Start, then open the Jong Sart store.'}</p>
                </div>
                <div className="flex min-w-0 justify-center pb-2 lg:justify-end">
                  <StorefrontPhoneDemo isKm={isKm} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="group overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.025]">
                <div className="h-52 overflow-hidden bg-[#f1f3f6] p-5 dark:bg-[#15171d]">
                  <div className="grid h-full grid-cols-[54px_1fr] rounded-2xl border border-slate-200 bg-white shadow-[0_18px_45px_-28px_rgba(15,23,42,0.55)] transition-transform duration-500 group-hover:-translate-y-1 dark:border-white/10 dark:bg-[#111318]">
                    <div className="border-r border-slate-100 p-3 dark:border-white/10">
                      <img src="/logo/logo-website.png" alt="" className="h-7 w-7 object-contain" />
                      <div className="mt-5 space-y-2">
                        {[BarChart3, ShoppingBag, Box, Users].map((Icon, index) => (
                          <div key={index} className={`flex h-7 items-center justify-center rounded-md ${index === 0 ? 'bg-[#F97316] text-white' : 'text-slate-400'}`}><Icon className="h-3.5 w-3.5" /></div>
                        ))}
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="h-2.5 w-20 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        {['$12.8k', '384', '126'].map(value => (
                          <div key={value} className="rounded-lg border border-slate-100 p-2 dark:border-white/10"><div className="text-xs font-bold">{value}</div></div>
                        ))}
                      </div>
                      <div className="mt-3 flex h-16 items-end gap-1.5 rounded-lg bg-slate-50 px-3 pb-2 dark:bg-white/[0.03]">
                        {[35, 55, 42, 70, 58, 82, 72].map((height, index) => <div key={index} className="flex-1 rounded-t-sm bg-[#F97316]/70" style={{ height: `${height}%` }} />)}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F97316]/10 text-[#F97316]"><Store className="h-5 w-5" /></span>
                    <h3 className="text-lg font-bold">{isKm ? 'ហាង និងផ្ទាំងគ្រប់គ្រង' : 'Storefront + admin'}</h3>
                  </div>
                  <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{isKm ? 'គ្រប់គ្រងផលិតផល ស្តុក ការបញ្ជាទិញ និងអតិថិជនពីកន្លែងតែមួយ។' : 'Manage products, inventory, orders, and customers from one workspace.'}</p>
                </div>
              </div>

              <div className="group overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.025]">
                <div className="flex h-52 items-center justify-center bg-[#edf7f6] p-5 dark:bg-[#14201f]">
                  <div className="w-full max-w-[280px] rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_18px_45px_-28px_rgba(15,23,42,0.55)] transition-transform duration-500 group-hover:-translate-y-1 dark:border-white/10 dark:bg-[#111318]">
                    <div className="flex items-center justify-between"><img src="/logo/khqr.png" alt="KHQR" className="h-7 w-auto" /><img src="/logo/aba.png" alt="ABA" className="h-7 w-auto" /></div>
                    <div className="mt-5 flex items-center gap-4">
                      <img src="/logo/QR-Code.svg" alt={isKm ? 'KHQR កូដទូទាត់' : 'KHQR payment code'} className="h-24 w-24 shrink-0 rounded-lg border border-slate-100 bg-white p-1 object-contain dark:border-white/10" />
                      <div>
                        <div className="text-[11px] text-slate-500">{isKm ? 'ចំនួនទូទាត់' : 'Amount'}</div>
                        <div className="mt-1 text-2xl font-bold">$48.50</div>
                        <div className="mt-3 rounded-full bg-emerald-100 px-3 py-1.5 text-center text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">{isKm ? 'រង់ចាំការស្កេន' : 'Ready to scan'}</div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><CreditCard className="h-5 w-5" /></span>
                    <h3 className="text-lg font-bold">{isKm ? 'KHQR និង ABA' : 'KHQR + ABA'}</h3>
                  </div>
                  <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{isKm ? "ភ្ជាប់ KHQR លើគម្រោងបង់ប្រាក់ ដើម្បីទទួលប្រាក់តាមធនាគារក្នុងស្រុក។" : "Connect KHQR on a paid plan so customers can pay with their banking app."}</p>
                </div>
              </div>

              <div className="group overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.025]">
                <div className="flex h-52 items-center justify-center bg-[#edf4ff] p-5 dark:bg-[#121827]">
                  <div className="w-full max-w-[290px] rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_18px_45px_-28px_rgba(15,23,42,0.55)] transition-transform duration-500 group-hover:-translate-y-1 dark:border-white/10 dark:bg-[#111318]">
                    <div className="flex items-center gap-3 border-b border-slate-100 pb-3 dark:border-white/10">
                      <img src="/logo/telegram.png" alt="Telegram" className="h-9 w-9 object-contain" />
                      <div><div className="text-sm font-bold">Amatak Store</div><div className="text-[10px] text-slate-400">Bot</div></div>
                    </div>
                    <div className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-1 mt-3 ml-7 rounded-2xl rounded-tl-sm bg-[#eef6ff] p-3 dark:bg-blue-500/10">
                      <div className="text-xs font-bold">🛍 {isKm ? 'ការបញ្ជាទិញថ្មី' : 'New order received'}</div>
                      <div className="mt-1 text-xs">#AM-1048 · Sunscreen × 2 · $48.50</div>
                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{isKm ? "គំរូ · រង់ចាំការទូទាត់" : "Example · Payment pending"}</div>
                    </div>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600"><TelegramIcon /></span>
                    <h3 className="text-lg font-bold">{isKm ? 'Telegram ការជូនដំណឹង' : 'Telegram notifications'}</h3>
                  </div>
                  <p className="mt-3 leading-7 text-slate-600 dark:text-slate-300">{isKm ? 'ទទួលការជូនដំណឹងការបញ្ជាទិញថ្មី ដើម្បីកុំខកខានអតិថិជន។' : 'Get order alerts instantly so no customer request gets missed.'}</p>
                </div>
              </div>
            </div>
          </FadeIn>
        </section>

        <section id="platform" className="bg-slate-50 py-24 dark:bg-white/[0.025]">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <FadeIn>
              <div className="max-w-2xl">
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F97316]">{isKm ? 'មុខងារសំខាន់' : 'Built for daily operations'}</p>
                <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
                  {isKm ? 'អ្វីដែលអ្នកត្រូវការ ដើម្បីលក់បានលឿនជាងមុន' : 'Everything you need to run commerce'}
                </h2>
              </div>
            </FadeIn>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {features.map((feature, index) => (
                <FadeIn key={feature.title} delay={index * 0.08} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#111318]">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F97316]/10 text-[#F97316]">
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
          <div className="mx-auto mb-16 max-w-7xl px-5"><DashboardPreview isKm={isKm} /></div>
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <div className="grid items-center gap-14 lg:grid-cols-2">
              <FadeIn>
                <div className="rounded-[28px] border border-slate-200 bg-slate-950 p-7 text-white shadow-2xl dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-400">{isKm ? 'របាយការណ៍ថ្ងៃនេះ' : 'Today’s overview'}</p>
                      <p className="mt-2 text-3xl font-bold">$2,480</p>
                    </div>
                    <BarChart3 className="h-8 w-8 text-[#F97316]" />
                  </div>
                  <div className="mt-10 flex h-44 items-end gap-3">
                    {[32, 46, 38, 62, 54, 74, 88, 68, 92, 78].map((height, index) => (
                      <div key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-[#F97316]/30 to-[#F97316]" style={{ height: `${height}%` }} />
                    ))}
                  </div>
                </div>
              </FadeIn>
              <FadeIn delay={0.1}>
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F97316]">{isKm ? 'ទិដ្ឋភាពរបស់អ្នក' : 'One clear view'}</p>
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
          <h2 className="mb-10 text-center text-3xl font-bold">{isKm ? "ចាប់ផ្ដើមលក់តាម ៣ ជំហាន" : "Start selling in three steps"}</h2>
          <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 md:grid-cols-3 lg:px-8">
            {[
              [Store, isKm ? '១. បង្កើតហាង' : '1. Create your store', isKm ? 'ចុះឈ្មោះ ដាក់ឈ្មោះហាង និងជ្រើសរើសរចនាប័ទ្ម។' : 'Sign up, name your store and choose a design.'],
              [Box, isKm ? '២. បន្ថែមផលិតផល' : '2. Add products', isKm ? 'បញ្ចូលរូបភាព តម្លៃ និងចំនួនក្នុងស្តុក។' : 'Upload photos, set prices and enter stock levels.'],
              [Users, isKm ? '៣. ចែករំលែកហាង' : '3. Share your store', isKm ? 'ភ្ជាប់ក្រុម Telegram រួចចែករំលែកតំណហាង ឬ QR កូដ។' : 'Connect a Telegram group and share your store link or QR code.'],
            ].map(([Icon, title, text]) => (
              <div key={String(title)} className="text-center">
                <Icon className="mx-auto h-7 w-7 text-[#F97316]" />
                <h3 className="mt-5 text-lg font-bold">{title as string}</h3>
                <p className="mt-2 leading-7 text-slate-600 dark:text-slate-300">{text as string}</p>
              </div>
            ))}
          </div>
        </section>

        <PricingSection isKm={isKm} />
        <FAQSection isKm={isKm} />
        <div className="mx-auto max-w-7xl px-5 text-center">
          <Link href={isKm ? "/register" : "/en/register"} className="inline-flex items-center gap-2 rounded-full bg-[#F97316] px-6 py-4 font-bold text-slate-950">
            {isKm ? 'បង្កើតហាងឥតគិតថ្លៃ' : 'Create your free store'} <ArrowRight size={18} />
          </Link>
        </div>
        <section id="contact" className="bg-slate-50 py-24 dark:bg-white/[0.025]">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
            <FadeIn>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#F97316]">{isKm ? 'ទំនាក់ទំនង' : 'Talk to us'}</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{isKm ? 'តើយើងអាចជួយអ្វីដែរ?' : 'How can we help?'}</h2>
              <p className="mt-5 text-lg leading-8 text-slate-600 dark:text-slate-300">
                {isKm ? 'ទាក់ទងក្រុម អមតៈ សម្រាប់សំណួរ ការបញ្ចាក់គម្រោង ឬការជួយចាប់ផ្តើម។' : 'Contact the Amatak team for setup help, plan questions, or a quick product walkthrough.'}
              </p>
              <div className="mt-8 space-y-3 text-sm font-semibold">
                <p>support@amatak.com</p>
                <p>096 392 5127</p>
                <a href="https://t.me/Emma_Heang" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#F97316]"><TelegramIcon />@Emma_Heang</a>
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
          <Link href="/" className="opacity-90 hover:opacity-100"><img src="/logo/Amatak-orange.svg" alt={isKm ? 'អមតៈ' : 'Amatak'} className="h-9 w-auto" /></Link>
          <div className="flex flex-wrap justify-center gap-6 text-sm font-semibold text-slate-500 dark:text-slate-400">
            <a href="#platform" className="hover:text-[#F97316]">{isKm ? 'មុខងារ' : 'Platform'}</a>
            <a href="#pricing" className="hover:text-[#F97316]">{isKm ? 'តម្លៃ' : 'Pricing'}</a>
            <a href="#contact" className="hover:text-[#F97316]">{isKm ? 'ទំនាក់ទំនង' : 'Contact'}</a>
          </div>
          <p className="text-center text-sm text-slate-400 md:text-right">© {new Date().getFullYear()} {isKm ? 'អមតៈ' : 'Amatak'}.</p>
        </div>
      </footer>
    </div>
  );
}
