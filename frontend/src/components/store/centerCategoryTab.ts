export function centerCategoryTab(tab: HTMLElement) {
  const row = tab.closest<HTMLElement>('.overflow-x-auto');
  if (!row || row.scrollWidth <= row.clientWidth) return;

  const item = tab.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  row.scrollTo({
    left: row.scrollLeft + item.left - bounds.left - (bounds.width - item.width) / 2,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}
