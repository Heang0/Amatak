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
  const generated = useRef<Language | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const request = useRef<AbortController | null>(null);

  function cancel() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    request.current?.abort();
    request.current = null;
  }

  useEffect(() => {
    generated.current = null;
    setBusy(null);
    setError('');
    return cancel;
  }, [formKey]);

  function field(lang: Language) {
    const other = lang === 'en' ? 'km' : 'en';
    const set = lang === 'en' ? setEn : setKm;
    const apply = lang === 'en' ? setKm : setEn;
    const value = lang === 'en' ? en : km;
    const target = lang === 'en' ? km : en;

    async function translate(text: string) {
      if (!text.trim() || !token) return;
      cancel();
      const controller = new AbortController();
      request.current = controller;
      setBusy(other);
      setError('');
      try {
        const res = await fetch((process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000') + '/api/translate', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, from: lang, to: other }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!data.translatedText) throw new Error();
        if (!controller.signal.aborted) {
          generated.current = other;
          apply(data.translatedText);
        }
      } catch {
        if (!controller.signal.aborted) setError(isKm
          ? 'មិនអាចបកប្រែបានទេ។ សូមសាកល្បងម្ដងទៀត។'
          : 'Translation unavailable. Please retry or enter the text manually.');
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
          if (generated.current === lang) generated.current = null;
          if (!next.trim()) {
            if (generated.current === other) apply('');
            return;
          }
          if (!target.trim() || generated.current === other) {
            setBusy(other);
            timer.current = setTimeout(() => translate(next), 450);
          }
        },
        onBlur: () => { if (timer.current) void translate(value); },
      },
    };
  }
  return { en: field('en'), km: field('km'), busy, error };
}
