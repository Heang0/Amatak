export default function DiscountBadge({ value, km, rounded = false }: {
  value: number; km: boolean; rounded?: boolean;
}) {
  const percent = Math.min(100, Number(value));
  if (!(percent > 0)) return null;
  const label = km ? `បញ្ចុះ ${percent}%` : `${percent}% OFF`;
  return (
    <span aria-label={label} className={`pointer-events-none inline-flex items-center whitespace-nowrap bg-red-600 px-1.5 py-0.5 text-[clamp(10px,5.5cqw,12px)] font-bold leading-relaxed text-white ${rounded ? 'rounded-full' : ''}`}>
      <span className="hidden [@container(min-width:145px)]:inline">{label}</span>
      <span className="[@container(min-width:145px)]:hidden">−{percent}%</span>
    </span>
  );
}
