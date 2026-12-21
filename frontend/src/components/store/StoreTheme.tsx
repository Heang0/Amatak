'use client';

import './skincare.css';
import { useSearchParams } from 'next/navigation';
import { StoreThemeContext, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreTheme({ saved, color, children }: { color?: string; saved: string; children: React.ReactNode }) {
  const query = useSearchParams();
  const preview = query?.get('theme');
  const theme = preview || saved;
  const accent = query?.get('color') || color || '#111111';
  return (
    <StoreThemeContext.Provider value={theme}>
      <div data-store-theme={theme}
        style={theme === 'skincare-clean' ? { '--skin-accent': accent, '--skin-contrast': getContrastTextColor(accent) } as React.CSSProperties : undefined}
        className={theme === 'skincare-clean'
          ? 'mx-auto min-h-screen w-full lg:w-[70%] selection:bg-black/10 dark:selection:bg-white/10'
          : 'mx-auto min-h-screen w-full lg:w-[70%] selection:bg-black/10 dark:selection:bg-white/10'}>
        {children}
        <div id="store-dialogs" />
      </div>
    </StoreThemeContext.Provider>
  );
}
