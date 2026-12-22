import type { ReactNode } from 'react';

export default function ProfileSectionHeading({ title, children }: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="flex min-h-11 items-center text-left text-lg font-semibold leading-7 tracking-normal">
        {title}
      </h2>
      {children}
    </div>
  );
}
