import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Store from '../models/Store.js';

/**
 * Aggregate requested item quantities by productId so duplicate lines or variants
 * of the same product are checked and updated together.
 */
export const aggregateItemQuantities = (items = []) => {
  const quantities = new Map();
  for (const item of items) {
    const id = item.productId?.toString();
    const qty = Number(item.quantity);
    if (!id || !Number.isFinite(qty) || qty <= 0) {
      const err = new Error('Invalid product or quantity in order items');
      err.statusCode = 400;
      throw err;
    }
    quantities.set(id, (quantities.get(id) || 0) + qty);
  }
  return quantities;
};

/**
 * Verify all products exist and have enough available stock for the order.
 * Returns a Map of productId -> Product document.
 */
export const validateStockAvailability = async (items = []) => {
  const quantities = aggregateItemQuantities(items);
  const productIds = Array.from(quantities.keys());
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  for (const [productId, requestedQty] of quantities.entries()) {
    const product = productMap.get(productId);
    if (!product) {
      const err = new Error(`Product not found: ${productId}`);
      err.statusCode = 404;
      throw err;
    }

    const available = Number(product.stock ?? 0);
    if (available <= 0) {
      const err = new Error(`"${product.title}" is currently out of stock.`);
      err.statusCode = 400;
      throw err;
    }
    if (available < requestedQty) {
      const err = new Error(`Only ${available} unit(s) left in stock for "${product.title}".`);
      err.statusCode = 400;
      throw err;
    }
  }

  return productMap;
};

/**
 * Send Telegram low-stock alert for any product at or below threshold (5).
 */
export const notifyLowStockIfNeeded = async (storeId, updatedProducts = []) => {
  const lowProducts = updatedProducts.filter((p) => p && p.stock <= 5);
  if (lowProducts.length === 0 || !process.env.TELEGRAM_BOT_TOKEN) return;

  try {
    const store = await Store.findById(storeId);
    if (!store?.telegramGroupId) return;

    const { sendTelegramNotification } = await import('../services/telegramBot.js');
    for (const product of lowProducts) {
      const alertMsg = `⚠️ *Low Stock Alert!*\n\nProduct: *${product.title}*\nCurrent Stock: *${product.stock}* left!\n\nPlease restock soon to avoid running out.`;
      await sendTelegramNotification(store.telegramGroupId, alertMsg);
    }
  } catch (err) {
    console.error('Failed to send low stock alert', err);
  }
};

/**
 * Atomically deduct stock for instant orders (e.g. CASH POS).
 * Rolls back previous decrements if any product runs out mid-request.
 */
export const deductOrderStockAtomic = async (items = [],session) => {
  const quantities = aggregateItemQuantities(items);
  const deducted = [];
  const updatedProducts = [];

  try {
    for (const [productId, qty] of quantities.entries()) {
      const updated = await Product.findOneAndUpdate(
        { _id: productId, stock: { $gte: qty } },
        { $inc: { stock: -qty } },
        { new: true, session }
      );

      if (!updated) {
        if (session) throw Object.assign(Error('Stock changed'),{statusCode:409});
        const current = await Product.findById(productId);
        const name = current?.title || productId;
        const available = current ? Number(current.stock ?? 0) : 0;
        const err = new Error(
          available <= 0
            ? `"${name}" is out of stock.`
            : `Only ${available} unit(s) left in stock for "${name}".`
        );
        err.statusCode = 400;
        throw err;
      }

      deducted.push({ productId, qty });
      updatedProducts.push(updated);
    }

    return updatedProducts;
  } catch (err) {
    if (session) throw err;
    for (const entry of deducted) {
      await Product.findByIdAndUpdate(entry.productId, { $inc: { stock: entry.qty } });
    }
    throw err;
  }
};

/**
 * Idempotently deduct stock once an order is confirmed PAID (via verify or webhook).
 * Guards against double-deduction using Order.stockDeducted.
 */
export const deductPaidOrderStock = async (orderId,session) => {
  const lockedOrder = await Order.findOneAndUpdate(
    { _id: orderId, stockDeducted: { $ne: true } },
    { $set: { stockDeducted: true } },
    { new: true, session }
  );

  if (!lockedOrder) return [];

  const quantities = aggregateItemQuantities(lockedOrder.items);
  const updatedProducts = [];

  for (const [productId, qty] of quantities.entries()) {
    // Prefer conditional decrement so stock stays non-negative
    let updated = await Product.findOneAndUpdate(
      { _id: productId, storeId: lockedOrder.storeId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true, session }
    );

    // If stock changed while customer was paying KHQR, clamp to 0 rather than going negative
    if (!updated) {
      updated = await Product.findOneAndUpdate(
        { _id:productId,storeId:lockedOrder.storeId },
        { $set: { stock: 0 } },
        { new: true, session }
      );
    }

    if (updated) updatedProducts.push(updated);
  }

  if (!session) await notifyLowStockIfNeeded(lockedOrder.storeId, updatedProducts);
  return updatedProducts;
};

/**
 * Idempotently restore stock when a previously deducted order is cancelled.
 */
export const restoreOrderStock = async (orderId) => {
  const lockedOrder = await Order.findOneAndUpdate(
    { _id: orderId, stockDeducted: true },
    { $set: { stockDeducted: false } },
    { new: true }
  );

  if (!lockedOrder) return;

  const quantities = aggregateItemQuantities(lockedOrder.items);
  for (const [productId, qty] of quantities.entries()) {
    await Product.findByIdAndUpdate(productId, { $inc: { stock: qty } });
  }
};
