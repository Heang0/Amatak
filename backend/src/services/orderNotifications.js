import Order from '../models/Order.js';
import Store from '../models/Store.js';
import User from '../models/User.js';
import { storeTelegramIdentity } from './storeTelegramIdentity.js';
import { deductPaidOrderStock, notifyLowStockIfNeeded } from '../utils/inventoryUtils.js';

const labels = {
  PROCESSING: 'កំពុងរៀបចំ • Processing',
  SHIPPED: 'កំពុងដឹកជញ្ជូន • Shipped',
  DELIVERED: 'បានដឹកជញ្ជូនដល់ • Delivered',
  COMPLETED: 'បានបញ្ចប់ • Completed',
  CANCELLED: 'បានលុបចោល • Cancelled',
};

const escapeHtml = value => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');

async function resolveMerchantContact(order, customer) {
  if (!order.customerId || order.isGuest || order.orderSource === 'POS') {
    return null;
  }

  try {
    const contact = await storeTelegramIdentity.getContact(
      String(order.storeId),
      String(order.customerId)
    );

    return contact || customer;
  } catch {
    return customer;
  }
}

function notificationOptions(customer) {
  const buttons = [];

  const username = customer?.username;
  const telegramId = String(customer?.telegramId || '');

  if (username && /^[A-Za-z0-9_]{5,32}$/.test(username)) {
    buttons.push([{
      text: 'Message @' + username,
      url: 'https://t.me/' + username,
    }]);
  } else if (/^[1-9]\d{0,18}$/.test(telegramId)) {
    buttons.push([{
      text: 'Open Telegram Profile',
      url: 'tg://user?id=' + telegramId,
    }]);
  }

  buttons.push([{
    text: 'View Orders',
    url: 'https://amatak-kh.site/admin/orders',
  }]);

  return {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: buttons },
  };
}

async function formatMerchantOrder(order, store, paid) {
  await order.populate('items.productId', 'title');

  const { name, phone, address } = order.guestInfo || {};
  const e = escapeHtml;

  const items = (order.items || []).slice(0, 20).map(item =>
    e(item.quantity) + ' × ' +
    e(String(item.productId?.title || 'Product').slice(0, 80)) +
    (!paid && Number.isFinite(Number(item.price))
      ? ' — ' + e(Number(item.price * item.quantity).toFixed(2)) +
        ' ' + e(order.paymentCurrency || 'USD')
      : '')
  );

  if (order.items?.length > 20) {
    items.push('… +' + (order.items.length - 20) + ' more');
  }

  return [
    paid
      ? '<b>✅ បានទទួលប្រាក់ • Payment confirmed</b>'
      : '<b>🛍️ ការបញ្ជាទិញថ្មី • New order</b>',
    e(store.name) + ' • #' + e(String(order._id).slice(0, 10).toUpperCase()),
    paid && order.inventoryState === 'REVIEW_REQUIRED'
      ? '<b>⚠️ ត្រូវពិនិត្យស្តុក • Inventory review required. Do not fulfill.</b>'
      : '',
    '',
    '<b>' + e(Number(order.totalAmount).toFixed(2)) + ' ' +
      e(order.paymentCurrency || 'USD') + '</b>',
    paid
      ? '🟡 ' + e(labels[order.orderStatus] || order.orderStatus)
      : '⚠️ មិនទាន់បានទូទាត់ • Payment not collected',
    '',
    '<b>👤 អតិថិជន • Customer</b>',
    e(String(name || 'Customer').slice(0, 100)),
    phone ? '📞 ' + e(String(phone).slice(0, 40)) : '',
    '',
    '<b>🚚 ការដឹកជញ្ជូន • Delivery</b>',
    address ? '📍 ' + e(String(address).slice(0, 200)) : '',
    e(order.deliveryPartner || 'Standard'),
    order.deliveryNote
      ? 'Note: ' + e(String(order.deliveryNote).slice(0, 150))
      : '',
    '',
    '<b>📦 ផលិតផល • Order items</b>',
    ...items,
    '',
    '<b>វិធីទូទាត់ • Payment method:</b> ' +
      e(order.paymentMethod || 'KHQR'),
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

export async function sendOrderAlerts(order, purchase, send) {
  if (order.paymentStatus !== 'PAID') return;

  if (!send) {
    if (!process.env.TELEGRAM_BOT_TOKEN) return;
    send = (await import('./telegramBot.js')).sendTelegramNotification;
  }

  const [store, customer] = await Promise.all([
    Store.findById(order.storeId).select('name telegramGroupId'),
    order.customerId && !order.isGuest && order.orderSource !== 'POS'
      ? User.findOne({
          _id: order.customerId,
          role: 'customer',
        }).select('telegramId')
      : null,
  ]);

  if (!store) return;

  const summary = [
    purchase
      ? '✅ បានទទួលប្រាក់ • Payment confirmed'
      : '📦 ស្ថានភាពការបញ្ជាទិញ • Order update',
    store.name + ' • #' + String(order._id).slice(0, 10).toUpperCase(),
    purchase && order.totalAmount + ' ' + order.paymentCurrency,
    labels[order.orderStatus] || order.orderStatus,
  ].filter(Boolean).join('\n');

  await Promise.all([
    customer?.telegramId && send(customer.telegramId, summary, {}),
    store.telegramGroupId && (async () => {
      if (purchase) {
        const message = await formatMerchantOrder(order, store, true);
        await send(
          store.telegramGroupId,
          message,
          notificationOptions(await resolveMerchantContact(order, customer))
        );
      } else {
        await send(store.telegramGroupId, summary, {});
      }
    })(),
  ]);
}

export function notifyOrder(order, purchase) {
  sendOrderAlerts(order, purchase).catch(error =>
    console.error('Order alert failed', error.message)
  );
}

export async function sendNewOrderAlert(order, send) {
  if (!send) {
    const { default: bot } = await import('./telegramBot.js');
    if (!bot) throw new Error('Telegram bot is disabled');
    send = (chatId, message, options) =>
      bot.sendMessage(chatId, message, options);
  }

  const store = await Store.findById(order.storeId)
    .select('name telegramGroupId');

  if (!store?.telegramGroupId) {
    throw new Error('Store Telegram group is not connected');
  }

  const customer = order.customerId && !order.isGuest && order.orderSource !== 'POS'
    ? await User.findOne({
        _id: order.customerId,
        role: 'customer',
      }).select('telegramId')
    : null;

  const message = await formatMerchantOrder(order, store, false);

  await send(
    store.telegramGroupId,
    message,
    notificationOptions(await resolveMerchantContact(order, customer))
  );
}

export function notifyNewOrder(order) {
  sendNewOrderAlert(order).catch(error => console.error('New order Telegram alert failed', error.message));
}

export async function confirmPaidOrder(order, deduct = deductPaidOrderStock, notify = notifyOrder) {
  // Only the first verified callback claims the transition.
  const claim = async session => {
    const paid = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'PAID' }, orderStatus: { $ne: 'CANCELLED' } },
      { $set: { paymentStatus:'PAID', paymentCheckAt: null, ...(order.orderStatus === 'PENDING' && {orderStatus:'PROCESSING'}) } },
      { new:true, session }
    );
    if (!paid) {
      const latePayment = await Order.findOneAndUpdate(
        {
          _id: order._id,
          paymentStatus: { $ne: 'PAID' },
          orderStatus: 'CANCELLED'
        },
        { $set: {
          paymentStatus: 'PAID',
          inventoryState: 'REVIEW_REQUIRED'
        } },
        { new: true, session }
      );

      if (!latePayment) return null;

      console.error('Late payment requires reconciliation:', order._id);
      return { paid: latePayment, products: [] };
    }
    const products = await deduct(paid._id,session);
    const current = session
      ? await Order.findOneAndUpdate(
          { _id: paid._id },
          { $set: { paymentStatus: 'PAID' } },
          { new: true, session }
        )
      : paid;
    return { paid: current || paid, products };
  };
  const result = deduct === deductPaidOrderStock ? await Order.db.transaction(claim) : await claim();
  if (!result) return;
  notify(result.paid,true);
  if (result.products?.length) await notifyLowStockIfNeeded(result.paid.storeId,result.products);
}
