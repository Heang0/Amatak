import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryPlan, ReviewError } from '../src/services/inventoryPlan.js';

const a = 'a'.repeat(24);
const b = 'b'.repeat(24);
const items = [{ productId: b, quantity: 2 }, { productId: a, quantity: 1 }, { productId: a, quantity: 2 }];
test('aggregate repeated products and subtract only recorded units', () => {
  assert.deepEqual(inventoryPlan(items, { [a]: 1, [b]: 2 }), {
    missing: { [a]: 2 }, totals: { [a]: 3, [b]: 2 }
  });
  assert.deepEqual(Object.keys(inventoryPlan(items, {}).missing), [a, b]);
});
test('reject ambiguous, overdrawn or already complete histories', () => {
  for (const previous of [null, [], { other: 1 }, { [a]: 4 }, { [a]: -1 }, { [a]: '2' }, { [a]: 3, [b]: 2 }]) {
    assert.throws(() => inventoryPlan(items, previous), ReviewError);
  }
  assert.throws(() => inventoryPlan([], {}), ReviewError);
  assert.throws(() => inventoryPlan([{ productId: a, quantity: 0 }], {}), ReviewError);
});
