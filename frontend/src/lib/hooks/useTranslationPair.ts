'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { useAuthStore } from '@/lib/store/useAuthStore';

type Language = 'en' | 'km';

export function useTranslationPair(
  formKey: string | undefined,
  en: string, km: string,
  setEn: (text: string) => void, setKm: (text: string) => void,
) {
  const token = useAuthStore(state => state.user?.token);
  const isKm = useLocale() === 'km';
  const [busy, setBusy] = useState<Language | null>(null);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  function cancel() {
    request.current?.abort();
    request.current = null;
  }

  useEffect(() => {
    setBusy(null);
    setError('');
    return cancel;
  }, [formKey]);

  function field(lang: Language) {
    const other = lang === 'en' ? 'km' : 'en';
    const set = lang === 'en' ? setEn : setKm;
    const apply = lang === 'en' ? setKm : setEn;
    const value = lang === 'en' ? en : km;

    async function translate(text: string) {
      if (!text.trim() || !token) return;
      cancel();
      const controller = new AbortController();
      request.current = controller;
      setBusy(other);
      setError('');
      const message = (en: string, km: string) => isKm ? km : en;
      try {
        if (text.length > 5000) {
          setError(message('Translate up to 5,000 characters at once.', 'អាចបកប្រែបានត្រឹម ៥០០០ តួអក្សរក្នុងមួយលើក។'));
          return;
        }
        const res = await fetch((process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/translate', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, from: lang, to: other }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (res.status === 401) {
          setError(message('Sign in again to translate.', 'សូមចូលគណនីម្តងទៀតដើម្បីបកប្រែ។'));
          return;
        }
        if (res.status === 429) {
          setError(message('Translation is temporarily unavailable due to provider limits. Try again shortly or enter the translation manually.', 'សេវាបកប្រែមិនអាចប្រើបានជាបណ្តោះអាសន្ន ដោយសារកំណត់របស់អ្នកផ្តល់សេវា។ សូមសាកល្បងម្ដងទៀត ឆាប់ៗ ឬបញ្ចូលការបកប្រែដោយខ្លួនឯង។'));
          return;
        }
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!data.translatedText) throw new Error();
        if (!controller.signal.aborted) {
          apply(data.translatedText);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof TypeError
          ? message('Cannot reach the translation server. Check your connection.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនបកប្រែបានទេ។ សូមពិនិត្យការតភ្ជាប់។')
          : message('Translation unavailable. Retry or enter the translation manually.', 'សេវាបកប្រែមិនអាចប្រើបានទេ។ សូមសាកល្បងម្តងទៀត ឬបញ្ចូលការបកប្រែដោយខ្លួនឯង។'));
      } finally {
        if (request.current === controller) {
          request.current = null;
          setBusy(null);
        }
      }
    }

    return {
      translate: () => translate(value),
      input: {
        value,
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          const next = event.target.value;
          cancel();
          setError('');
          setBusy(null);
          set(next);
        },
      },
    };
  }
  return { en: field('en'), km: field('km'), busy, error };
}
