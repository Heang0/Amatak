export class ReviewError extends Error {}

export function inventoryPlan(items, previous) {
  const invalid = () => { throw new ReviewError('INVALID_HISTORY'); };
  if (!items.length || !previous || typeof previous !== 'object' || Array.isArray(previous)) invalid();
  const totals = new Map();
  for (const { productId, quantity } of items) {
    if (!/^[a-f0-9]{24}$/i.test(productId) || !Number.isSafeInteger(quantity) || quantity <= 0) invalid();
    const sum = (totals.get(productId) || 0) + quantity;
    if (!Number.isSafeInteger(sum)) invalid();
    totals.set(productId, sum);
  }
  for (const [id, qty] of Object.entries(previous)) {
    if (!totals.has(id) || !Number.isSafeInteger(qty) || qty < 0 || qty > totals.get(id)) invalid();
  }
  const missing = {};
  for (const id of [...totals.keys()].sort()) {
    const delta = totals.get(id) - (previous[id] ?? 0);
    if (delta) missing[id] = delta;
  }
  if (!Object.keys(missing).length) invalid();
  return { missing, totals: Object.fromEntries(totals) };
}
