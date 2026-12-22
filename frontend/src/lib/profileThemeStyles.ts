export function getProfileTabsContainerClass(themeStyle: string) {
  if (themeStyle === 'neo-brutalism') {
    return 'flex items-center gap-2 overflow-x-auto border-b-[4px] border-black dark:border-white pb-2 mb-6';
  }
  if (themeStyle === 'tech-minimal') {
    return 'flex items-center gap-2 overflow-x-auto border-b border-[#333] pb-2 mb-6';
  }
  if (themeStyle === 'skincare-clean') {
    return 'skin-profile-tabs grid items-stretch gap-1 rounded-2xl border border-[var(--line)] bg-[var(--wash)] p-1 mb-6';
  }
  if (themeStyle === 'soft-rounded') {
    return 'flex items-center gap-2 overflow-x-auto bg-gray-100 dark:bg-white/5 rounded-full p-1 mb-6';
  }
  if (themeStyle === 'default') {
    return 'flex items-center gap-3 overflow-x-auto border-b border-gray-200 dark:border-white/10 pb-1 mb-6';
  }
  return 'flex items-center gap-4 overflow-x-auto border-b border-gray-100 dark:border-white/[0.08] pb-1 mb-6';
}

export function getProfileTabClass(themeStyle: string, active: boolean, isKhmer: boolean) {
  const typography = isKhmer ? 'tracking-normal' : 'uppercase tracking-widest';
  const base = `shrink-0 px-3 py-2.5 text-xs font-bold transition-colors ${typography}`;

  if (themeStyle === 'neo-brutalism') {
    return `${base} border-[3px] border-black dark:border-white font-black ${
      active ? 'bg-[#ffeb3b] text-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]' : 'bg-white dark:bg-black text-gray-600 dark:text-gray-300'
    }`;
  }
  if (themeStyle === 'tech-minimal') {
    return `${base} border ${
      active ? 'border-[#00FFcc] bg-[#00FFcc]/5 text-[#00FFcc] shadow-[0_0_10px_rgba(0,255,204,0.2)]' : 'border-transparent text-gray-500 hover:border-[#00FFcc]/40 hover:text-[#00FFcc]'
    }`;
  }
  if (themeStyle === 'skincare-clean') {
    return 'min-h-11 rounded-xl px-1 sm:px-4 py-2 text-xs sm:text-sm font-semibold leading-5 transition-colors ' +
      (active ? 'skin-cta' : 'hover:bg-[var(--paper)]');
  }
  if (themeStyle === 'soft-rounded') {
    return `${base.replace('text-xs', 'text-sm')} rounded-full ${
      active ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'text-gray-600 dark:text-gray-300'
    }`;
  }
  if (themeStyle === 'default') {
    return `${base} border-b-2 ${
      active ? 'border-gray-900 dark:border-white text-gray-900 dark:text-white' : 'border-transparent text-gray-500 dark:text-gray-400'
    }`;
  }
  return `${base} border-b ${
    active ? 'border-black dark:border-white text-gray-900 dark:text-white' : 'border-transparent text-gray-400'
  }`;
}
