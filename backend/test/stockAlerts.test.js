import test from 'node:test';
import assert from 'node:assert/strict';
import { stockMessages } from '../src/services/stockAlerts.js';
const item = (stock, deductedUnits = 1) => ({ id:'abc', storeId:'one', title:'Tea_[A]', sku:'T1', stock, deductedUnits });
const messages = (...items) => stockMessages('one', items);
test('crossing five, including bulk sales, alerts once per product', () => {
  assert.match(messages(item(5))[0], /Remaining: 5/);
  assert.equal(messages(item(3,4), item(3,4))[0].split('T1').length, 2);
  assert.deepEqual(messages(item(6), item(4), item(1,4)), []);
});
test('sellout alerts even when already low, with a separate alert after restock', () => {
  assert.match(messages(item(0))[0], /Sold out/);
  assert.match(messages(item(0,8))[0], /Sold out/);
  assert.match(messages(item(4,7))[0], /Low stock/);
});
test('reject other stores, invalid quantities and missing references', () => {
  assert.deepEqual(messages({...item(0),storeId:'two'}, item(-1), item(0,0), {...item(5),id:null}), []);
});
test('batch messages stay short and omit customer fields', () => {
  const output=messages(...Array.from({length:100},(_,id)=>({...item(5),id:String(id),phone:'SECRET'})));
  assert.ok(output.length > 1 && output.every(s=>s.length<3600 && !s.includes('SECRET')));
});
