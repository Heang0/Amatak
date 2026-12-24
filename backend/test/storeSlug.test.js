import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { db } from '../src/db/index.ts';
import { createStore, updateStore, checkStoreSlug } from '../src/controllers/storeController.js';

test('store names can repeat while short URLs are unique, even during concurrent signup', async t => {
  const client = new PGlite();
  t.after(() => client.close());
  await client.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  const journal = JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url)));
  for (const {tag} of journal.entries) {
    await client.exec(readFileSync(new URL('../drizzle/' + tag + '.sql', import.meta.url), 'utf8'));
  }
  const isolated = drizzle(client);
  for (const method of ['select', 'insert', 'update', 'transaction'])
    t.mock.method(db, method, isolated[method].bind(isolated));
  await client.exec("INSERT INTO users(id,name,role) SELECT 'u'||i,'Owner','store_admin' FROM generate_series(1,6) i");
  const call = async (handler, req) => {
    const res = {code:200, set(){return this},status(n){this.code=n;return this},json(body){this.body=body}};
    await handler(req,res);
    return res;
  };
  const create = async (id, name='JebJob', slug='jebjob') => {
    const res = await call(createStore,{user:{_id:'u'+id},body:{name,slug,currency:'KHR'}});
    assert.equal(res.code,201,JSON.stringify(res.body));
    assert.equal(res.body.name,name);
    return res.body;
  };
  const first = await create(1);
  assert.equal(first.slug,'jebjob');
  assert.equal(first.paymentSettings.currency,'KHR');
  const preview = await call(checkStoreSlug,{query:{slug:'JebJob'}});
  assert.deepEqual(preview.body,{available:false,slug:'jebjob-2'});
  const others = await Promise.all([create(2),create(3)]);
  assert.deepEqual(others.map(s=>s.slug).sort(),['jebjob-2','jebjob-3']);
  assert.equal((await create(4,'JebJob','Custom Shop')).slug,'custom-shop');
  assert.equal((await create(5,'Admin','admin')).slug,'admin-2');
  const edit = body => call(updateStore,{params:{id:first._id},user:{_id:'u1'},body});
  const conflict = await edit({slug:'jebjob-2'});
  assert.equal(conflict.code,409);
  assert.equal((await edit({name:'   '})).code,400);
  assert.equal((await edit({slug:'new-address'})).code,409);
  const saved = await edit({name:'JebJob',slug:'jebjob',category:'Clothing'});
  assert.equal(saved.body.slug,'jebjob');
  assert.equal(saved.body.name,'JebJob');
  assert.equal(saved.body.category,'Clothing');
  assert.equal((await create(6)).slug,'jebjob-4');
  const rename = await edit({name:'  JebJob Skincare  '});
  assert.equal(rename.body.name,'JebJob Skincare');
  assert.equal(rename.body.slug,'jebjob-skincare');
  assert.equal((await edit({name:'Custom Shop'})).body.slug,'custom-shop-2');
  assert.equal((await edit({name:'CUSTOM SHOP'})).body.slug,'custom-shop-2');
  assert.equal((await edit({name:'Admin'})).body.slug,'admin-3');
  assert.equal((await edit({name:'ហាង'})).body.slug,'shop');
  const denied = await call(updateStore,{params:{id:first._id},user:{_id:'u2'},body:{name:'Other'}});
  assert.equal(denied.code,403);
  assert.equal((await edit({category:'Clothing'})).body.slug,'shop');
});
