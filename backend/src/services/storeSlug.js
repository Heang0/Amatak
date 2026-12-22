import { db } from '../db/index.ts';
import { stores } from '../db/schema.ts';
import { inArray } from 'drizzle-orm';

// These paths belong to the platform (see frontend/src/lib/storePath.ts).
const reserved = new Set(['admin', 'superadmin', 'login', 'register', 'favorites', 'orders',
  'payment', 'store', 'api', 'en', 'km', '_next', '_vercel']);

export function slugBase(value) {
  if (typeof value !== 'string') return '';
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function slugConflict(error) {
  const cause = error?.cause ?? error;
  return cause?.code === '23505' &&
    (cause.constraint_name ?? cause.constraint) === 'stores_slug_unique';
}

export async function availableSlug(base, currentSlug) {
  if (!base) throw new Error('Missing store URL');
  for (let start = 1; ; start += 32) {
    const candidates = Array.from({length: 32}, (_, i) =>
      start + i === 1 ? base : base + '-' + (start + i));
    const rows = await db.select({slug: stores.slug}).from(stores)
      .where(inArray(stores.slug, candidates));
    const taken = new Set(rows.map(row => row.slug));
    const free = candidates.find(slug => !reserved.has(slug) && (slug === currentSlug || !taken.has(slug)));
    if (free) return free;
  }
}

// A preview is not a reservation. PostgreSQL decides which concurrent write wins.
export async function createWithSlug(base, create, currentSlug) {
  for (;;) {
    const slug = await availableSlug(base, currentSlug);
    try {
      return await create(slug);
    } catch (error) {
      if (!slugConflict(error)) throw error;
    }
  }
}
