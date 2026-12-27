import test from 'node:test';
import assert from 'node:assert/strict';
import { failUnpaid, reconcileReceipt } from '../src/services/pendingPayment.js';

function fixture(status = 'PENDING', promoClaimId = 'original') {
  const session = {};
  const order = { _id: 'a', storeId: 's', paymentStatus: status, promoClaimId };
  const promo = { usedCount: 2 };
  const Order = {
    db: { transaction: async fn => {
      const before = { ...order };
      try { return await fn(session); } catch (err) {
        Object.assign(order, before);
        throw err;
      }
    } },
    findOneAndUpdate(filter, update, options) {
      assert.equal(options.session, session);
      if (filter._id !== order._id || filter.paymentStatus !== order.paymentStatus) return null;
      return Object.assign(order, update.$set);
    }
  };
  promo.findOneAndUpdate = (filter, update, options) => {
    assert.equal(options.session, session);
    assert.deepEqual(filter, { _id: 'original', storeId: 's', usedCount: { $gt: 0 } });
    if (!promo.usedCount) return null;
    promo.usedCount += update.$inc.usedCount;
    return promo;
  };
  return { order, promo, fail: () => failUnpaid(Order, promo, order._id) };
}

test('duplicate unpaid cancellation returns one use to the original promo', async () => {
  const { fail, promo, order } = fixture();
  await fail();
  await fail();
  assert.equal(promo.usedCount, 1);
  assert.equal(order.orderStatus, 'CANCELLED');
  assert.equal(order.paymentStatus, 'FAILED');
  assert.equal(order.paymentCheckAt, null);
});

test('paid, historical and zero-counter orders never reduce another claim', async () => {
  for (const state of [fixture('PAID'), fixture('PENDING', null)]) {
    await state.fail();
    assert.equal(state.promo.usedCount, 2);
  }
  const { promo, fail } = fixture();
  promo.usedCount = 0;
  await fail();
  assert.equal(promo.usedCount, 0);
});

test('counter errors propagate to the transaction', async () => {
  const { order, promo, fail } = fixture();
  promo.findOneAndUpdate = () => { throw Error('storage failure'); };
  await assert.rejects(fail, /storage failure/);
  assert.equal(order.paymentStatus, 'PENDING');
});

const order = { _id:'a', paymentMethod:'KHQR', bakongMd5:'p', paymentStatus:'PENDING',
  orderStatus:'PENDING', totalAmount: 1.25, paymentCurrency:'USD' };
const receipt = { id:'p', reference_id:'a', amount:'1.25', currency:'USD', status:'paid' };
test('verified terminal receipts select exactly one transition', async () => {
  for (const status of ['expired','failed','approved','paid']) {
    const calls = [];
    await reconcileReceipt(order, { ...receipt, status }, id => calls.push('fail:' + id),
      row => calls.push('paid:' + row._id));
    assert.deepEqual(calls, [['expired','failed'].includes(status) ? 'fail:a' : 'paid:a']);
  }
});

test('pending, mismatched and unknown receipts preserve claims', async () => {
  for (const changed of [{status:'pending'}, {status:'unknown'}, {status:'failed', id:'other'},
    {reference_id:'b', status:'expired'}, {amount:'1.24'}, {currency:'KHR'}, {amount:null}]) {
    await reconcileReceipt(order, { ...receipt, ...changed }, assert.fail, assert.fail);
  }
});

test('cash, legacy providers, cancelled and reserved orders are excluded from sweep', async () => {
  for (const changed of [{paymentMethod:'CASH'}, {khpayTransactionId:'x'},
    {orderStatus:'CANCELLED'}, {inventoryState:'RESERVED'}, {paymentStatus:'PAID'}]) {
    assert.equal(await reconcileReceipt({ ...order, ...changed }, receipt, assert.fail, assert.fail), 'skip');
  }
});
