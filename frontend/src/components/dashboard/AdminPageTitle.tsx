import type { ReactNode } from 'react';

export function AdminPageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-3xl dark:text-white">
      {children}
    </h1>
  );
}
