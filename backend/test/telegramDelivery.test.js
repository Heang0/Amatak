import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { db } from '../src/db/index.ts';
import { storeTelegramIdentity } from '../src/services/storeTelegramIdentity.js';
import { telegramDelivery } from '../src/controllers/telegramDelivery.js';

test('Mini App shares addresses only with its verified Telegram customer', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`CREATE TABLE users (
    id text PRIMARY KEY, name text NOT NULL, role text NOT NULL, telegram_id text UNIQUE,
    email text, password text, google_id text, profile_pic text, phone text, address text,
    addresses jsonb DEFAULT '[]', favorites jsonb, created_at timestamptz, updated_at timestamptz
  )`);
  const local = drizzle(pg);
  t.mock.method(db, 'transaction', callback => local.transaction(callback));
  let telegramId = '100';
  t.mock.method(storeTelegramIdentity, 'getContact', async (store, user) =>
    store === 'shop' && user === 'mini' ? { telegramId } : null);
  const first = { recipientName: 'One', phoneNumber: '123', addressString: 'Street A' };
  const second = { ...first, addressString: 'Street B' };
  await pg.query("INSERT INTO users(id,name,role,telegram_id,addresses) VALUES ('web','A','customer','100',$1), ('admin','B','store_admin','200','[]')",
    [JSON.stringify([{ ...first, isDefault: true }])]);
  async function request(body, overrides = {}) {
    const res = { set() {}, sendStatus(code) { return code; }, json(data) { return data; } };
    return telegramDelivery({
      method: body ? 'POST' : 'GET', user: { _id: 'mini', role: 'customer' },
      authStoreId: 'shop', merchantTelegramCustomer: true, body, ...overrides,
    }, res);
  }
  assert.equal(await request(null, { authStoreId: 'other' }), 403);
  assert.equal(await request(null, { merchantTelegramCustomer: false }), 403);
  assert.deepEqual(await request(), [{ ...first, isDefault: true }]);
  assert.deepEqual(await request({ ...second, telegramId: '200', userId: 'admin' }),
    [{ ...first, isDefault: false }, { ...second, isDefault: true }]);
  assert.equal((await request(second)).length, 2);
  const web = (await pg.query("SELECT addresses FROM users WHERE id='web'")).rows[0];
  assert.equal(web.addresses[1].addressString, second.addressString);
  assert.ok(web.addresses[1]._id);
  telegramId = '200';
  assert.equal(await request(first), 403);
  telegramId = '300';
  assert.deepEqual(await request(), []);
  await request(first);
  assert.deepEqual(await request(), [{ ...first, isDefault: true }]);
});
