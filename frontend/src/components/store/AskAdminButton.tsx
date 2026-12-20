'use client';

import TelegramIcon from '@/components/ui/TelegramIcon';

interface AskAdminButtonProps {
  product: any;
  store?: any;
  locale: string;
}

export default function AskAdminButton({ product, store, locale }: AskAdminButtonProps) {
  const isKm = locale === 'km';
  const productTitle = String(product?.title || product?.titleKm || 'this product');
  const message = `Hello! I'm interested in "${productTitle}" and would like to ask a question.`;

  const handleAsk = () => {
    const telegramUsername = (store?.contact?.telegramUsername || '')
      .trim()
      .replace(/^@/, '')
      .replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, '')
      .split(/[/?#]/)[0];

    if (!telegramUsername) return;
    window.open(`https://t.me/${telegramUsername}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  if (!store?.contact?.telegramUsername) return null;

  return (
    <button
      type="button"
      onClick={handleAsk}
      className="fixed right-4 bottom-24 md:right-6 md:bottom-6 z-[90] h-12 px-5 rounded-full bg-[#229ED9] text-white shadow-lg flex items-center gap-2 text-sm font-bold hover:bg-[#1d8fc5] active:scale-[0.98] transition-all"
      aria-label={isKm ? 'សួរអំពីផលិតផលនេះ' : 'Ask about this product'}
    >
      <TelegramIcon size={22} />
      <span>{isKm ? 'សួរអំពីផលិតផល' : 'Ask about this product'}</span>
    </button>
  );
}
