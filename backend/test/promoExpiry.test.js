import test from 'node:test';
import assert from 'node:assert/strict';
import { createPromoCode, updatePromoCode } from '../src/controllers/promoController.js';
import { promoCodes } from '../src/db/schema.ts';
import PromoCode from '../src/models/PromoCode.js';
import Store from '../src/models/Store.js';

for (const handler of [createPromoCode, updatePromoCode]) {
  test(handler.name + ' supports expiry, no expiry and invalid input', async t => {
    t.mock.method(Store, 'findOne', async () => ({ _id: 'shop' }));
    t.mock.method(PromoCode, 'findOne', async () => null);
    const saved = [];
    const save = async row => {
      saved.push(row.validUntil === null ? null : promoCodes.validUntil.mapToDriverValue(row.validUntil));
      return row;
    };
    t.mock.method(PromoCode, 'create', save);
    t.mock.method(PromoCode, 'findById', async () => ({
      storeId: 'shop', code: 'SAVE', validUntil: new Date(), save() { return save(this); },
    }));
    const expiry = '2027-01-31T16:59:59.999Z';
    for (const validUntil of [expiry, null, 'invalid']) {
      const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, json() {} };
      await handler({
        user: { _id: 'owner' }, params: { id: 'promo' },
        body: { storeId: 'shop', code: 'SAVE', discountType: 'PERCENTAGE', discountValue: 10, validUntil },
      }, res);
      assert.equal(res.statusCode, validUntil === 'invalid' ? 400 : handler === createPromoCode ? 201 : 200);
    }
    assert.deepEqual(saved, [expiry, null]);
  });
}
