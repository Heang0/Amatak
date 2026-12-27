import { and, count, desc, eq, gt, getTableColumns, inArray, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { orders, products } from './schema.ts';
import { attachOrderItems } from './postgresCompat.js';

// Keep the same page boundaries when several records have the same timestamp.
async function readPage(table, columns, where, page, limit, inlineTotal = false) {
  if (table === products && inlineTotal && page === 1) {
    const rows = await db.select({
      ...columns,
      catalogTotal: sql`(select count(*) from ${products} where ${where})`,
    }).from(products).where(where)
      .orderBy(desc(products.createdAt), desc(products.id)).limit(limit);

    const total = Number(rows[0]?.catalogTotal ?? 0);
    for (const row of rows) delete row.catalogTotal;
    return { rows, total };
  }

  const offset = (page - 1) * limit;
  const rows = await db.select(columns).from(table).where(where)
    .orderBy(desc(table.createdAt), desc(table.id)).limit(limit).offset(offset);
  // A short nonempty page (or empty first page) gives the exact count for free.
  if (rows.length < limit && (rows.length || !offset)) return { rows, total: offset + rows.length };
  const [result] = await db.select({ total: count() }).from(table).where(where);
  return { rows, total: result.total };
}

const summaryColumns = Object.fromEntries([
  'categoryId', 'title', 'titleKm', 'slug', 'price', 'discountPercentage', 'imageUrl',
  'images', 'stock', 'sku', 'barcode', 'variants', 'isBestSeller', 'createdAt',
].map(key => [key, products[key]]));

export async function productPage(storeId, { page, limit, search, categoryId, excludeId, summary, discounted, imageMode, ids }) {
  const filters = [eq(products.storeId, storeId)];
  if (ids !== undefined) {
    if (!Array.isArray(ids) || !ids.length) {
      return { products: [], total: 0 };
    }
    filters.push(inArray(products.id, ids));
  }
  if (discounted) filters.push(gt(products.discountPercentage, 0));
  if (categoryId) filters.push(eq(products.categoryId, categoryId));
  if (excludeId) filters.push(ne(products.id, excludeId));
  if (search) {
    // Match literal substrings, including % and _, as the previous JS matcher did.
    filters.push(or(...[products.title, products.titleKm, products.sku, products.barcode]
      .map(column => sql`strpos(lower(${column}), lower(${search})) > 0`)));
  }
  const columns = summary && imageMode === 'url'
    ? {
        ...summaryColumns,
        imageUrl: sql`CASE
          WHEN ${products.imageUrl} ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$'
          THEN '/api/products/image/' || ${products.storeId} || '/' || ${products.id} || '?v=' || md5(${products.imageUrl})
          ELSE ${products.imageUrl}
        END`,
        images: sql`CASE
          WHEN ${products.imageUrl} ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$'
THEN '[]'::jsonb
          ELSE ${products.images}
        END`,
      }
    : summary ? summaryColumns : getTableColumns(products);
  const inlineTotal = summary && imageMode === 'url' && ids === undefined;
  const { rows, total } = await readPage(
    products, { ...columns, _id: products.id }, and(...filters), page, limit, inlineTotal
  );
  for (const row of rows) {
    row.category = row.categoryId;
    if (summary) delete row.categoryId;
  }
  return { products: rows, total };
}

export async function paidOrderPage(storeId, page, limit) {
  const where = and(
    eq(orders.storeId, storeId),
    eq(orders.paymentStatus, 'PAID'),
    or(
      ne(orders.orderStatus, 'CANCELLED'),
      eq(orders.inventoryState, 'REVIEW_REQUIRED')
    )
  );
  const { rows, total } = await readPage(orders, { ...getTableColumns(orders), _id: orders.id }, where, page, limit);
  return { orders: await attachOrderItems(rows), total };
}
