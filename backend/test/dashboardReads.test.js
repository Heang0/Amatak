import test from 'node:test';
import assert from 'node:assert/strict';
import SubscriptionPlan from '../src/models/SubscriptionPlan.js';
import { plansForStores, transactionWindow } from '../src/services/storePlan.js';
import { attachOrderItems } from '../src/db/postgresCompat.js';

test('one fallback read per list, fresh on the next request, paid plans stay separate', async t => {
  const now = new Date('2026-12-01T00:00:00Z');
  const paid = { plan: { isActive: true, expiresAt: '2027-01-01', planId: { price: 10 } } };
  const expired = { plan: { ...paid.plan, expiresAt: now.toISOString() } };
  let limit = 50;
  const read = t.mock.method(SubscriptionPlan, 'findOne', async filter => {
    assert.deepEqual(filter, { name: 'Free', price: 0 });
    return { price: 0, maxOrders: limit };
  });
  await plansForStores([paid], now);
  assert.equal(read.mock.callCount(), 0);
  const rows = await plansForStores([{}, paid, expired, {}], now);
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(rows.map(x => x.plan.price), [0, 10, 0, 0]);
  assert.equal(rows[2].expired, true);
  limit = 80;
  assert.equal((await plansForStores([{}], now))[0].plan.maxOrders, 80);
  assert.equal(read.mock.callCount(), 2);
  assert.equal(rows[0].plan.maxOrders, 50);
});

test('monthly window uses UTC and rolls over at the new year', () => {
  const range = transactionWindow(new Date('2027-01-01T06:59:59+07:00'));
  assert.equal(range.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
  assert.equal(range.$lt.toISOString(), '2027-01-01T00:00:00.000Z');
});

test('interleaved items keep their order, IDs and source data', async () => {
  const items = Array.from({length: 1000}, (_, i) => Object.freeze({
    id: String(i), orderId: String(i % 2), productId: 'p', quantity: 1
  }));
  const connection = { select: () => ({ from: () => ({ where: async () => items }) }) };
  const rows = ['0','1','2'].map(id => Object.freeze({ id }));
  const result = await attachOrderItems(rows, connection);
  assert.deepEqual(result.map(r => r.items.length), [500,500,0]);
  for (const row of result) {
    assert.deepEqual(row.items, items.filter(i => i.orderId === row.id).map(i => ({...i, _id: i.id})));
  }
});
