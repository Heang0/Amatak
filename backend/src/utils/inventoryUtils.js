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
export const reserveOrderInventory = async (items, storeId, session) => {
  if (!session || !storeId) {
    throw new Error('Inventory reservation requires a transaction and store');
  }

  const quantities = aggregateItemQuantities(items);
  const deductions = {};
  const products = [];

  if (!quantities.size) {
    throw Object.assign(new Error('Order items required'), { statusCode: 400 });
  }

  // Consistent lock ordering reduces concurrent checkout deadlocks.
  const entries = [...quantities.entries()].sort(
    ([a], [b]) => a.localeCompare(b)
  );

  for (const [productId, qty] of entries) {
    if (!/^[a-f0-9]{24}$/i.test(productId) ||
        !Number.isSafeInteger(qty) || qty <= 0) {
      throw Object.assign(
        new Error('Invalid inventory quantity or product'),
        { statusCode: 400 }
      );
    }

    const updated = await Product.findOneAndUpdate(
      { _id: productId, storeId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true, session }
    );

    if (!updated) {
      throw Object.assign(
        new Error('Stock changed. Please refresh your cart.'),
        { statusCode: 409 }
      );
    }

    deductions[productId] = qty;
    products.push(updated);
  }

  return { deductions, products };
};

export const deductPaidOrderStock = async (orderId,session) => {
  if (!session) {
    const products = await Order.db.transaction(
      tx => deductPaidOrderStock(orderId, tx)
    );

    if (products.length) {
      const order = await Order.findById(orderId);
      if (order) {
        await notifyLowStockIfNeeded(order.storeId, products);
      }
    }

    return products;
  }

  // Reserved inventory has already been removed from available stock.
  const finalized = await Order.findOneAndUpdate(
    {
      _id: orderId,
      inventoryState: 'RESERVED',
      stockDeducted: true
    },
    {
      $set: {
        inventoryState: 'DEDUCTED'
      }
    },
    { new: true, session }
  );

  if (finalized) return [];

  const lockedOrder = await Order.findOneAndUpdate(
    { _id: orderId, stockDeducted: { $ne: true } },
    { $set: { stockDeducted: true } },
    { new: true, session }
  );

  if (!lockedOrder) return [];

  const quantities = aggregateItemQuantities(lockedOrder.items);
  const updatedProducts = [];
  const deductions = {};
  let requiresReview = false;

  const entries = [...quantities.entries()].sort(
    ([a], [b]) => a.localeCompare(b)
  );

  for (const [productId, qty] of entries) {
    if (!Number.isSafeInteger(qty) || qty <= 0) {
      requiresReview = true;
      continue;
    }

    const updated = await Product.findOneAndUpdate(
      { _id: productId, storeId: lockedOrder.storeId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true, session }
    );

    if (!updated) {
      requiresReview = true;
      continue;
    }

    deductions[productId] = qty;
    updatedProducts.push(updated);
  }

  await Order.findOneAndUpdate(
    { _id: orderId },
    { $set: {
      inventoryState: requiresReview ? 'REVIEW_REQUIRED' : 'DEDUCTED',
      inventoryDeductions: deductions
    } },
    { new: true, session }
  );

  if (requiresReview) {
    console.error('Paid order inventory requires review:', orderId);
  }

  return updatedProducts;
};

/**
 * Idempotently restore stock when a previously deducted order is cancelled.
 */
export const restoreRecordedInventory = async (order, session) => {
  if (!session || !order?.storeId) {
    throw new Error('Inventory restoration requires a transaction and store');
  }

  const deductions = order.inventoryDeductions;

  if (!deductions || typeof deductions !== 'object' ||
      Array.isArray(deductions)) {
    throw Object.assign(
      new Error('Inventory deduction history unavailable'),
      { statusCode: 409 }
    );
  }

  const entries = Object.entries(deductions).sort(
    ([a], [b]) => a.localeCompare(b)
  );

  if (!entries.length) {
    throw Object.assign(
      new Error('Inventory deduction history is empty'),
      { statusCode: 409 }
    );
  }

  for (const [productId, qty] of entries) {
    if (!/^[a-f0-9]{24}$/i.test(productId) ||
        !Number.isSafeInteger(qty) || qty <= 0) {
      throw Object.assign(
        new Error('Invalid inventory deduction record'),
        { statusCode: 409 }
      );
    }

    const restored = await Product.findOneAndUpdate(
      { _id: productId, storeId: order.storeId },
      { $inc: { stock: qty } },
      { new: true, session }
    );

    if (!restored) {
      throw Object.assign(
        new Error('Unable to restore recorded inventory'),
        { statusCode: 409 }
      );
    }
  }
};

export const restoreOrderStock = async (orderId, session) => {
  if (!session) {
    return Order.db.transaction(tx => restoreOrderStock(orderId, tx));
  }

  const lockedOrder = await Order.findOneAndUpdate(
    { _id: orderId, stockDeducted: true },
    { $set: { stockDeducted: false } },
    { new: true, session }
  );

  if (!lockedOrder) return;

  if (lockedOrder.inventoryState === 'RESERVED' || lockedOrder.inventoryState === 'DEDUCTED') {
    await restoreRecordedInventory(lockedOrder, session);
    await Order.findOneAndUpdate(
      { _id: orderId, stockDeducted: false },
      { $set: { inventoryState: 'RELEASED' } },
      { new: true, session }
    );
    return;
  }

  throw Object.assign(
    new Error('Inventory deduction history requires manual review'),
    { statusCode: 409 }
  );
};
