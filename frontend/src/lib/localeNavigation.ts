import type { MouseEvent } from 'react';

export const navigateStoreLocale = (event: MouseEvent<HTMLAnchorElement>, locale: string) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  event.preventDefault();

  const nextLocale = locale === 'en' ? 'km' : 'en';
  const currentPath = window.location.pathname.replace(/^\/(?:en|km)(?=\/|$)/, '') || '/';
  const nextPath =
    nextLocale === 'en'
      ? currentPath === '/'
        ? '/en'
        : `/en${currentPath}`
      : currentPath;

  window.location.assign(`${nextPath}${window.location.search}${window.location.hash}`);
};
