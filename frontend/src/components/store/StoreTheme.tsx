'use client';

import { useSearchParams } from 'next/navigation';
import { StoreThemeContext } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreTheme({ saved, children }: { saved: string; children: React.ReactNode }) {
  const preview = useSearchParams()?.get('theme');
  const theme = preview || saved;
  return (
    <StoreThemeContext.Provider value={theme}>
      <div data-store-theme={theme} className="min-h-screen w-full lg:w-[70%] lg:mx-auto selection:bg-black/10 dark:selection:bg-white/10">
        {children}
        <div id="store-dialogs" />
      </div>
    </StoreThemeContext.Provider>
  );
}
