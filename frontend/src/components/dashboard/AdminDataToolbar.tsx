import type { ReactNode } from 'react';
import { Loader2, Search } from 'lucide-react';

interface AdminDataToolbarProps {
  children?: ReactNode;
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    ariaLabel: string;
  };
  actions?: ReactNode;
}

export function AdminDataToolbar({ children, search, actions }: AdminDataToolbarProps) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      {children && <div className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</div>}
      {(search || actions) && (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
          {search && (
            <label className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label={search.ariaLabel}
                value={search.value}
                onChange={event => search.onChange(event.target.value)}
                placeholder={search.placeholder}
                className="h-10 lg:h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2 text-base lg:text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#F97316] focus:ring-1 focus:ring-[#F97316]/20"
              />
            </label>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}

export function AdminToolbarIconButton({ label, onClick, children, disabled = false, pressed, loading = false }: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  pressed?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      title={label}
      disabled={disabled || loading}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 aria-pressed:bg-orange-50 aria-pressed:text-[#F97316] disabled:cursor-not-allowed disabled:opacity-40 sm:size-8"
    >
      {loading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : children}
    </button>
  );
}
