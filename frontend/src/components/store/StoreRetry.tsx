'use client';

export default function StoreRetry({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-slate-900 px-5 py-3 text-white">
      {label}
    </button>
  );
}
