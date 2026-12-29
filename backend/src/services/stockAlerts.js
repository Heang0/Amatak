const clean = value => String(value || '').replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 100);

// Both stock and quantity come from the same successful atomic update.
export function stockMessages(storeId, products) {
  const rows = new Map();
  for (const p of products) {
    if (!p || !storeId || String(p.storeId) !== String(storeId)) continue;
    const id = p._id || p.id;
    const { stock, deductedUnits } = p;
    if (!id || !Number.isSafeInteger(stock) || stock < 0 ||
        !Number.isSafeInteger(deductedUnits) || deductedUnits <= 0) continue;
    if (stock !== 0 && !(stock <= 5 && stock + deductedUnits > 5)) continue;
    const title = clean(p.titleKm) || clean(p.title) || String(id);
    const sku = clean(p.sku);
    const label = stock === 0 ? '🔴 អស់ស្តុក / Sold out' : '🟠 ស្តុកជិតអស់ / Low stock';
    rows.set(String(id), label + '\n' + title + (sku ? ' · ' + sku : '') + '\nនៅសល់ / Remaining: ' + stock);
  }
  const messages = [];
  for (const line of rows.values()) {
    const last = messages.length - 1;
    if (last < 0 || messages[last].length + line.length > 3500) messages.push(line);
    else messages[last] += '\n\n' + line;
  }
  return messages;
}
