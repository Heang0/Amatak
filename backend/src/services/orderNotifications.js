import Order from '../models/Order.js';
import Store from '../models/Store.js';
import User from '../models/User.js';
import { deductPaidOrderStock, notifyLowStockIfNeeded } from '../utils/inventoryUtils.js';

const labels = {
  PROCESSING: 'កំពុងរៀបចំ • Processing',
  SHIPPED: 'កំពុងដឹកជញ្ជូន • Shipped',
  DELIVERED: 'បានដឹកជញ្ជូនដល់ • Delivered',
  COMPLETED: 'បានបញ្ចប់ • Completed',
  CANCELLED: 'បានលុបចោល • Cancelled',
};

export async function sendOrderAlerts(order, purchase, send) {
  if (order.paymentStatus !== 'PAID') return;
  if (!send) {
    if (!process.env.TELEGRAM_BOT_TOKEN) return;
    send = (await import('./telegramBot.js')).sendTelegramNotification;
  }
  const [store, customer] = await Promise.all([
    Store.findById(order.storeId).select('name telegramGroupId'),
    order.customerId && !order.isGuest && order.orderSource !== 'POS'
      ? User.findOne({ _id: order.customerId, role: 'customer' }).select('telegramId') : null,
  ]);
  if (!store) return;
  const summary = [
    purchase ? '✅ បានទទួលប្រាក់ • Payment confirmed' : '📦 ស្ថានភាពការបញ្ជាទិញ • Order update',
    store.name + ' • #' + String(order._id).slice(0, 10).toUpperCase(),
    purchase && order.totalAmount + ' ' + order.paymentCurrency,
    labels[order.orderStatus] || order.orderStatus,
  ].filter(Boolean).join('\n');
  await Promise.all([
    customer?.telegramId && send(customer.telegramId, summary, {}),
    store.telegramGroupId && (async () => {
      const details = [summary];
      if (purchase) {
        await order.populate('items.productId', 'title');
        const { name, phone, address } = order.guestInfo || {};
        details.push(name, phone, address, order.deliveryPartner, order.paymentMethod,
          ...order.items.map(i => i.quantity + ' × ' + (i.productId?.title || 'Product')));
      }
      await send(store.telegramGroupId, details.filter(Boolean).join('\n').slice(0, 4000), {});
    })(),
  ]);
}

export function notifyOrder(order, purchase) {
  sendOrderAlerts(order, purchase).catch(error => console.error('Order alert failed', error.message));
}

export async function confirmPaidOrder(order, deduct = deductPaidOrderStock, notify = notifyOrder) {
  // Only the first verified callback claims the transition.
  const claim = async session => {
    const paid = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'PAID' }, orderStatus: { $ne: 'CANCELLED' } },
      { $set: { paymentStatus:'PAID', ...(order.orderStatus === 'PENDING' && {orderStatus:'PROCESSING'}) } },
      { new:true, session }
    );
    if (!paid) return null;
    const products = await deduct(paid._id,session);
    return {paid,products};
  };
  const result = deduct === deductPaidOrderStock ? await Order.db.transaction(claim) : await claim();
  if (!result) return;
  notify(result.paid,true);
  if (result.products?.length) await notifyLowStockIfNeeded(result.paid.storeId,result.products);
}
