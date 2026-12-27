import { and, asc, eq, inArray, isNull, isNotNull, lte } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders } from '../db/schema.ts';
import Order from '../models/Order.js';
import Store from '../models/Store.js';
import PromoCode from '../models/PromoCode.js';
import { openKey } from '../utils/merchantKeys.js';
import { checkCutLuyPaymentStatus } from './cutluyService.js';
import { confirmPaidOrder } from './orderNotifications.js';
import { failUnpaid, reconcileReceipt } from './pendingPayment.js';

// Lease a small batch. Do not hold database locks across HTTP requests.
async function leaseBatch() {
  return db.transaction(async tx => {
    const due = await tx.select({ id: orders.id }).from(orders).where(and(
      eq(orders.paymentStatus, 'PENDING'), eq(orders.orderStatus, 'PENDING'),
      eq(orders.paymentMethod, 'KHQR'), isNotNull(orders.bakongMd5),
      isNull(orders.khpayTransactionId), isNull(orders.inventoryState),
      eq(orders.stockDeducted, false), lte(orders.paymentCheckAt, new Date())
    )).orderBy(asc(orders.paymentCheckAt), asc(orders.id))
      .limit(10).for('update', { skipLocked: true });
    if (!due.length) return [];
    const retry = new Date(Date.now() + 5 * 60_000);
    await tx.update(orders).set({ paymentCheckAt: retry })
      .where(inArray(orders.id, due.map(row => row.id)));
    return due;
  });
}

let busy = false;
export async function sweepPayments() {
  if (busy) return;
  busy = true;
  try {
    for (const { id } of await leaseBatch()) {
      try {
        const order = await Order.findById(id);
        if (!order || order.paymentStatus !== 'PENDING' || !order.bakongMd5) continue;
        const store = await Store.findById(order.storeId).select('+paymentSettings.cutluyApiKey');
        if (!store) throw Error('Missing store');
        const apiKey = openKey(store.paymentSettings?.cutluyApiKey, order.storeId)?.trim()
          || process.env.CUTLUY_API_KEY;
        const receipt = await checkCutLuyPaymentStatus(order.bakongMd5, {
          apiKey, signal: AbortSignal.timeout(8000)
        });
        const result = await reconcileReceipt(order, receipt,
          key => failUnpaid(Order, PromoCode, key), confirmPaidOrder);
        if (result === 'unknown' || result === 'mismatch') {
          console.warn('Payment needs reconciliation:', id);
        }
      } catch {
        console.warn('Payment check failed, retry scheduled:', id);
      }
    }
  } catch {
    console.error('Could not load pending payment checks');
  } finally {
    busy = false;
  }
}
