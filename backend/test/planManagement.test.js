import test from 'node:test';
import assert from 'node:assert/strict';
import SubscriptionPlan from '../src/models/SubscriptionPlan.js';
import { updatePlan } from '../src/controllers/planController.js';

test('superadmin edits price, duration, limits and plan features without renaming a tier', async t => {
  const plan = { name: 'Pro', save: async () => plan };
  t.mock.method(SubscriptionPlan, 'findById', async () => plan);
  const body = { price: 12.55, durationDays: 45, maxProducts: 120, maxCategories: 8,
    maxOrders: 250, hasAnalytics: true, hasCustomDomain: false, hasPrioritySupport: true };
  await updatePlan({ params: { id: 'test' }, body: { ...body, name: 'Free' } },
    { json(value) { assert.equal(value, plan); } });
  assert.equal(plan.name, 'Pro');
  for (const [key, value] of Object.entries(body)) assert.equal(plan[key], value);
});

test('invalid prices and quotas never reach storage', async t => {
  const save = t.mock.fn();
  const plan = { name: 'Pro', save };
  t.mock.method(SubscriptionPlan, 'findById', async () => plan);
  for (const body of [{price:-1}, {price:1.005}, {maxProducts:-1}, {maxCategories:1.5},
    {durationDays:0}, {maxOrders:null}, {hasAnalytics:'false'}, {name:'Free',price:9}]) {
    if (body.name) plan.name = body.name;
    const res = { status(code) { this.code = code; return this; }, json() {} };
    await updatePlan({ params: { id: 'test' }, body }, res);
    assert.equal(res.code, 400);
  }
  assert.equal(save.mock.callCount(), 0);
});

test('expiry boundary and paid order window use UTC and preserve the old subscription', async t => {
  const { storePlan, monthlyTransactions } = await import('../src/services/storePlan.js');
  const { default: Order } = await import('../src/models/Order.js');
  const expiry = new Date('2026-12-01T00:00:00Z');
  const store = { plan: { planId: { price: 10, name: 'Pro' }, isActive: true, expiresAt: expiry.toISOString() } };
  t.mock.method(SubscriptionPlan, 'findOne', async () => ({ name:'Free', price:0 }));
  assert.equal((await storePlan(store, new Date(+expiry - 1))).daysLeft, 1);
  assert.equal((await storePlan(store, expiry)).plan.name, 'Free');
  assert.equal(store.plan.planId.name, 'Pro');
  const count = t.mock.method(Order, 'countDocuments', async () => 0);
  await monthlyTransactions('one', expiry);
  assert.deepEqual(count.mock.calls[0].arguments[0], {
    storeId:'one', paymentStatus:'PAID', orderStatus:{ $ne:'CANCELLED' },
    createdAt:{ $gte: expiry, $lt:new Date('2027-01-01T00:00:00Z') },
  });
});

test('purchase alerts link to contact and setup without transmitting bank credentials', async () => {
  const { purchaseMessage } = await import('../src/services/purchaseAlerts.js');
  const row = { payment_id:'payment', store_id:'merchant', amount:9.99, currency:'USD', plan:'Pro',
    store:'JebJob', owner:'Owner', username:'@test_owner', email:'test@example.org',
    paymentSettings:{cutluyApiKey:'private-api-key', cutluyPaymentLink:'private-bank-link'} };
  const payload = purchaseMessage(row);
  assert.doesNotMatch(JSON.stringify(payload), /private-api-key|private-bank-link/);
  const url = new URL(payload[1].reply_markup.inline_keyboard[0][0].url);
  assert.equal(url.hostname,'t.me');
  assert.equal(url.pathname,'/test_owner');
  assert.match(url.searchParams.get('text'),/bank payment link/);
  assert.doesNotMatch(purchaseMessage({...row,connected:true})[0],/Ask the admin/);
  assert.equal(purchaseMessage({...row,username:'https://example.com'})[1].reply_markup.inline_keyboard.length,1);
});
