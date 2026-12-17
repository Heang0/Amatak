'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const storeThemeCache = new Map<string, string>();
const inflightThemeRequests = new Map<string, Promise<string>>();

export const fetchStoreTheme = async (slug: string): Promise<string> => {
  if (!slug) return 'fashion-editorial';
  const cached = storeThemeCache.get(slug);
  if (cached) return cached;

  const inflight = inflightThemeRequests.get(slug);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const res = await fetch(`${API_URL}/api/stores/${slug}`);
      if (!res.ok) return 'fashion-editorial';
      const data = await res.json();
      const resolved = data?.branding?.themeStyle || 'fashion-editorial';
      storeThemeCache.set(slug, resolved);
      return resolved;
    } catch {
      return 'fashion-editorial';
    } finally {
      inflightThemeRequests.delete(slug);
    }
  })();

  inflightThemeRequests.set(slug, promise);
  return promise;
};

export const useResolvedThemeStyle = (slug?: string, initialThemeStyle?: string | null): string => {
  const searchParams = useSearchParams();
  const previewTheme = searchParams?.get('theme');

  const [fetchedTheme, setFetchedTheme] = useState<string>(() => {
    if (initialThemeStyle) {
      if (slug) storeThemeCache.set(slug, initialThemeStyle);
      return initialThemeStyle;
    }
    if (slug && storeThemeCache.has(slug)) {
      return storeThemeCache.get(slug)!;
    }
    return 'fashion-editorial';
  });

  useEffect(() => {
    if (initialThemeStyle) {
      if (slug) storeThemeCache.set(slug, initialThemeStyle);
      setFetchedTheme(initialThemeStyle);
      return;
    }
    if (!slug || previewTheme) return;
    fetchStoreTheme(slug).then((resolved) => setFetchedTheme(resolved));
  }, [slug, initialThemeStyle, previewTheme]);

  return previewTheme || fetchedTheme || 'fashion-editorial';
};

export const appendThemeParams = (href: string, searchParams: ReturnType<typeof useSearchParams>) => {
  const previewTheme = searchParams?.get('theme');
  const previewColor = searchParams?.get('color');
  if (!previewTheme && !previewColor) return href;

  const url = new URL(href, 'http://localhost');
  if (previewTheme) url.searchParams.set('theme', previewTheme);
  if (previewColor) url.searchParams.set('color', previewColor);
  return `${url.pathname}${url.search}`;
};

const parseHexLuminance = (hex?: string): number | null => {
  if (!hex || !hex.startsWith('#')) return null;
  let clean = hex.slice(1).trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/**
 * Returns inline color style + dark-mode contrast fallback class so store main text
 * uses the merchant's selected primaryColor while remaining readable in dark mode.
 */
export const getBrandTextProps = (color?: string) => {
  if (!color) return { style: undefined, className: '' };
  const lum = parseHexLuminance(color);
  return {
    style: { color },
    className: lum !== null && lum < 0.2 ? 'dark:!text-white' : '',
  };
};

/**
 * Returns a readable foreground text color ('#111111' or '#FFFFFF') for solid primaryColor buttons.
 */
export const getContrastTextColor = (bgHex?: string): string => {
  const lum = parseHexLuminance(bgHex);
  if (lum === null) return '#FFFFFF';
  return lum > 0.65 ? '#111111' : '#FFFFFF';
};
