import type { ReactNode } from 'react';

export function AdminPageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-lg font-semibold leading-tight tracking-tight text-gray-950 dark:text-white">
      {children}
    </h1>
  );
}
