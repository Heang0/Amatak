'use client';

import './skincare.css';
import './fashion.css';
import { useSearchParams } from 'next/navigation';
import { StoreThemeContext, getContrastTextColor } from '@/lib/hooks/useResolvedThemeStyle';

export default function StoreTheme({ saved, color, children }: { color?: string; saved: string; children: React.ReactNode }) {
  const query = useSearchParams();
  const preview = query?.get('theme');
  const theme = preview || saved;
  const accent = query?.get('color') || color || '#111111';
  // Only Fashion Editorial uses these variables. Keep other theme colors unchanged.
  const hex = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(accent) ? accent : '#111111';
  const rgb = hex.length === 4 ? hex.slice(1).split('').map(c => c + c).join('') : hex.slice(1);
  const channels = [0, 2, 4].map(i => parseInt(rgb.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  const fashionColors = {
    '--fashion-accent': hex,
    '--fashion-on-accent': luminance > 0.179 ? '#000000' : '#ffffff',
    '--fashion-selection-light': luminance <= 0.30 ? hex : '#171717',
    '--fashion-selection-dark': luminance >= 0.15 ? hex : '#f5f5f5',
    '--fashion-text-light': luminance <= 0.18 ? hex : '#171717',
    '--fashion-text-dark': luminance >= 0.30 ? hex : '#f5f5f5',
  } as React.CSSProperties;
  return (
    <StoreThemeContext.Provider value={theme}>
      <div data-store-theme={theme}
        style={theme === 'skincare-clean' ? { '--skin-accent': accent, '--skin-contrast': getContrastTextColor(accent) } as React.CSSProperties : theme === 'fashion-editorial' ? fashionColors : undefined}
        className="mx-auto min-h-screen w-full selection:bg-black/10 dark:selection:bg-white/10">
        {children}
        <div id="store-dialogs" />
      </div>
    </StoreThemeContext.Provider>
  );
}
