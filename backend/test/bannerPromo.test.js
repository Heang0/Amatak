import test from 'node:test';
import assert from 'node:assert/strict';
import { getStoreBySlug } from '../src/controllers/storeController.js';
import Store from '../src/models/Store.js';
import PromoCode from '../src/models/PromoCode.js';

test('storefront only advertises a selected, usable promo from the same merchant', async t => {
  const id = 'a'.repeat(24);
  const store = { _id: 'shop', branding: {}, plan: { planId: { price: 0 } } };
  t.mock.method(Store, 'findOne', () => ({
    select() { return this; },
    populate() { return { ...store }; },
  }));
  const promo = { code: 'SAVE', isActive: true, discountType: 'FIXED', discountValue: 5, minPurchase: 20 };
  let current = promo;
  const find = t.mock.method(PromoCode, 'findOne', async () => current);
  const read = async () => {
    let body;
    await getStoreBySlug({ params: { slug: 'demo' } }, { set() {}, json(data) { body = data; } });
    assert.equal(body._id, store._id);
    return body.bannerPromo;
  };
  assert.equal(await read(), undefined);
  assert.equal(find.mock.callCount(), 0);
  store.branding.bannerPromoId = id;
  assert.deepEqual(JSON.parse(JSON.stringify(await read())), {
    code: 'SAVE', discountType: 'FIXED', discountValue: 5, minPurchase: 20,
  });
  assert.deepEqual(find.mock.calls[0].arguments[0], { _id: id, storeId: store._id });
  for (current of [null, { ...promo, isActive: false }, { ...promo, validUntil: '2020-01-01' },
    { ...promo, usageLimit: 3, usedCount: 3 }]) {
    assert.equal(await read(), undefined);
  }
});
