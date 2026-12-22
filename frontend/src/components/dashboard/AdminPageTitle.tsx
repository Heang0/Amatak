import type { ReactNode } from 'react';

export function AdminPageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-2xl font-semibold leading-tight tracking-tight text-gray-950 sm:text-[30px] dark:text-white">
      {children}
    </h1>
  );
}
