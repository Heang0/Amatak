import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { db } from '../src/db/index.ts';
import { productPage, paidOrderPage } from '../src/db/storePages.js';
import Product from '../src/models/Product.js';
import Order from '../src/models/Order.js';

test('store lists page in SQL, preserving totals, literal searches and store boundaries', async t => {
  const client = new PGlite();
  t.after(() => client.close());
  await client.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  const journal = JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url)));
  for (const { tag } of journal.entries) {
    await client.exec(readFileSync(new URL('../drizzle/' + tag + '.sql', import.meta.url), 'utf8'));
  }
  const isolated = drizzle(client);
  t.mock.method(db, 'select', isolated.select.bind(isolated));
  await client.exec(`
    INSERT INTO users(id,name,role) VALUES ('u','one','store_admin'),('v','two','store_admin');
    INSERT INTO stores(id,owner_id,name,slug) VALUES ('a','u','A','one'),('b','v','B','two');
    INSERT INTO categories(id,name,slug,store_id) VALUES ('c','Sale','sale','a');
    INSERT INTO products(id,store_id,title,price,category_id,created_at)
      SELECT 'p'||i, 'a', 'Product '||i, i, 'c', now() - i * interval '1 second' FROM generate_series(1,1000) i;
    INSERT INTO products(id,store_id,title,price) VALUES ('extra','b','Product 10',10);
    UPDATE products SET sku='Low_50%' WHERE id='p1';
    INSERT INTO orders(id,store_id,payment_status,total_amount,created_at)
      SELECT 'o'||i, 'a', 'PAID', i, now() - i * interval '1 second' FROM generate_series(1,1000) i;
    INSERT INTO orders(id,store_id,total_amount) VALUES ('unpaid','a',100);
    UPDATE orders SET order_status='CANCELLED' WHERE id='o999';
    UPDATE orders SET store_id='b' WHERE id='o1000';
    INSERT INTO order_items(id,order_id,product_id,quantity,price)
      SELECT 'i'||i, 'o'||i, 'p'||i, 1, i FROM generate_series(1,1000) i;
  `);
  const page = await productPage('a', { page: 2, limit: 10, summary: true });
  assert.equal(page.total, 1000);
  assert.equal(page.products.length, 10);
  assert.equal(page.products[0]._id, 'p11');
  assert.equal(page.products[0].category, 'c');
  assert.equal('description' in page.products[0], false);
  const search = await productPage('a', { page: 1, limit: 10, search: 'LOW_50%', categoryId: 'c' });
  assert.equal(search.total, 1);
  assert.equal(search.products[0].id, 'p1');
  const excluded = await productPage('a', { page: 1, limit: 10, excludeId: 'p1', search: '%' });
  assert.equal(excluded.total, 0);
  const orders = await paidOrderPage('a', 2, 12);
  assert.equal(orders.total, 998);
  assert.equal(orders.orders.length, 12);
  assert.equal(orders.orders[0].items[0].productId, 'p13');
  assert.deepEqual(await paidOrderPage('a', 100, 12), { orders: [], total: 998 });
  assert.equal((await paidOrderPage('a', 84, 12)).orders.length, 2);

  if (process.env.BENCH_STORE_PAGES) {
    const filter = { storeId: 'a', paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' } };
    const cases = {
      oldProducts: async () => [await Product.find({storeId:'a'}).sort({createdAt:-1}).limit(10).lean(), await Product.countDocuments({storeId:'a'})],
      newProducts: () => productPage('a', {page:1, limit:10}),
      oldOrders: async () => [await Order.find(filter).sort({createdAt:-1}).limit(12), await Order.countDocuments(filter)],
      newOrders: () => paidOrderPage('a', 1, 12),
    };
    for (const [name, run] of Object.entries(cases)) {
      await run();
      const samples = [];
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        await run();
        samples.push(performance.now() - start);
      }
      t.diagnostic(name + ' median ms: ' + samples.sort((a,b) => a-b)[2].toFixed(1));
    }
  }
});
