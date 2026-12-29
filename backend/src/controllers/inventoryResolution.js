import { notifyLowStockIfNeeded } from '../utils/inventoryUtils.js';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders, orderItems, products, stores } from '../db/schema.ts';
import { inventoryPlan, ReviewError } from '../services/inventoryPlan.js';

export async function resolveInventory(req, res) {
  const actor = req.user?._id;
  const id = req.params.id;
  const action = req.body?.action;
  if (!actor || req.user.role !== 'store_admin') return res.sendStatus(403);
  const manual = action === 'fulfilled';
  if (!/^[a-f0-9]{24}$/i.test(id) || (!manual && action !== 'retry') ||
      (manual && req.body.confirmed !== true)) return res.sendStatus(400);
  try {
    const result = await db.transaction(async tx => {
      const [order] = await tx.select({
        storeId: orders.storeId, state: orders.inventoryState, status: orders.orderStatus,
        paid: orders.paymentStatus, source: orders.orderSource, attempted: orders.stockDeducted,
        previous: orders.inventoryDeductions, audit: orders.inventoryResolution
      }).from(orders).innerJoin(stores, eq(stores.id, orders.storeId))
        .where(and(eq(orders.id, id), eq(stores.ownerId, actor))).for('update', { of: orders });
      if (!order) throw new ReviewError('NOT_FOUND');
      if (order.state !== 'REVIEW_REQUIRED' || order.status !== 'PROCESSING' || order.paid !== 'PAID' ||
          order.source !== 'ONLINE' || !order.attempted || order.audit) throw new ReviewError('NOT_ELIGIBLE');

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      const { missing, totals } = inventoryPlan(items, order.previous);
      const changedProducts = [];
      for (const productId of Object.keys(totals).sort()) {
        const scope = and(eq(products.id, productId), eq(products.storeId, order.storeId));
        const qty = missing[productId];
        if (manual || !qty) {
          const [product] = await tx.select({ id: products.id }).from(products).where(scope);
          if (!product) throw new ReviewError('INVALID_HISTORY');
          continue;
        }
        const [changed] = await tx.update(products).set({
          stock: sql`${products.stock} - ${qty}`, updatedAt: new Date()
        }).where(and(scope, gte(products.stock, qty))).returning({
          id: products.id, storeId: products.storeId, title: products.title,
          titleKm: products.titleKm, sku: products.sku, stock: products.stock
        });
        // Throw so an earlier product update cannot survive a later shortage.
        if (!changed) throw new ReviewError('INSUFFICIENT_STOCK');
        changedProducts.push({ ...changed, deductedUnits: qty });
      }
      const now = new Date();
      const [updated] = await tx.update(orders).set({
        ...(manual ? { inventoryState: 'MANUAL_FULFILLED', orderStatus: 'COMPLETED' }
          : { inventoryState: 'DEDUCTED', inventoryDeductions: totals }),
        inventoryResolution: { actor, action, at: now.toISOString(), missing },
        updatedAt: now
      }).where(and(eq(orders.id, id), eq(orders.storeId, order.storeId),
        eq(orders.inventoryState, 'REVIEW_REQUIRED'))).returning({
        inventoryState: orders.inventoryState, orderStatus: orders.orderStatus
      });
      if (!updated) throw new ReviewError('NOT_ELIGIBLE');
      return { updated, changedProducts, storeId: order.storeId };
    });
    if (result.changedProducts.length) await notifyLowStockIfNeeded(result.storeId, result.changedProducts);
    return res.status(200).json(result.updated);
  } catch (error) {
    if (error instanceof ReviewError) {
      return res.status(error.message === 'NOT_FOUND' ? 404 : 409).json({ code: error.message });
    }
    return res.status(500).json({ message: 'Inventory resolution failed', requestId: req.requestId });
  }
}
