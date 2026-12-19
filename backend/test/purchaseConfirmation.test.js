import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmSubscription } from '../src/services/subscriptionPayment.js';
import { getNotifications } from '../src/controllers/notificationController.js';
import Store from '../src/models/Store.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import SubscriptionPlan from '../src/models/SubscriptionPlan.js';
import SubscriptionPayment from '../src/models/SubscriptionPayment.js';

test('only a matching subscription receipt activates the plan and duplicate callbacks do not renew it', async t => {
  const payment = { _id: 'sub', storeId: 'merchant', planId: 'pro', status: 'PENDING', md5Hash: 'receipt', amount: 29.99, currency: 'USD' };
  const receipt = { id: 'receipt', reference_id: 'sub', amount: '29.99', currency: 'USD' };
  t.mock.method(SubscriptionPlan, 'findById', async () => ({ _id: 'pro', durationDays: 30 }));
  t.mock.method(SubscriptionPayment.db, 'transaction', async fn => fn({}));
  const notifyPurchase = t.mock.fn();
  let claimed = false;
  t.mock.method(SubscriptionPayment, 'findOneAndUpdate', async (query, changes) => {
    assert.equal(query.status.$ne, 'PAID');
    assert.equal(changes.$set.status, 'PAID');
    if (claimed) return null;
    claimed = true;
    return payment;
  });
  const end = new Date(Date.now() + 3 * 86400000);
  t.mock.method(Store, 'lockPlan', async () => ({ planId: 'pro', isActive: true, expiresAt: end.toISOString() }));
  const apply = t.mock.method(Store, 'updateOne', async () => ({ matchedCount: 1 }));
  for (const bad of [{ id: 'other' }, { reference_id: 'other' }, { amount: 1 }, { currency: 'KHR' }]) {
    assert.equal(await confirmSubscription(payment, { ...receipt, ...bad }), false);
  }
  assert.equal(apply.mock.callCount(), 0);
  assert.equal(await confirmSubscription(payment, receipt, notifyPurchase), true);
  assert.equal(await confirmSubscription(payment, receipt, notifyPurchase), true);
  assert.equal(apply.mock.callCount(), 1);
  assert.deepEqual(notifyPurchase.mock.calls.map(c=>c.arguments), [[payment._id]]);
  assert.equal(apply.mock.calls[0].arguments[1].$set.plan.expiresAt.getTime(), end.getTime() + 30 * 86400000);
});

test('admin purchase alerts filter out unpaid and cancelled transactions before limiting results', async t => {
  t.mock.method(Store, 'findOne', async () => ({ _id: 'shop' }));
  const query = rows => ({ sort() { return this; }, limit() { return this; }, populate() { return rows; } });
  t.mock.method(Order, 'find', filter => {
    assert.deepEqual(filter, { storeId: 'shop', paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' } });
    return query([{ _id: 'order1', paymentStatus: 'PAID', totalAmount: 9 }]);
  });
  t.mock.method(SubscriptionPayment, 'find', filter => {
    assert.equal(filter.status, 'PAID');
    assert.equal(filter.storeId, 'shop');
    return query([{ _id: 'sub1', amount: 29.99, planId: { name: 'Pro' } }]);
  });
  t.mock.method(Product, 'find', () => ({ sort: () => ({ limit: () => [] }) }));
  let result;
  await getNotifications({ user: { _id: 'owner', role: 'store_admin' } }, { json: data => { result = data; } });
  assert.deepEqual(result.notifications.map(n => n.id).sort(), ['order_order1', 'subscription_sub1']);
});
