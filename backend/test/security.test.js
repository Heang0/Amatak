import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { TOTP } from 'otpauth';

process.env.NODE_ENV='test';
process.env.PERSIST_SESSIONS='false';
process.env.DATABASE_URL='postgres://localhost/unused';
process.env.JWT_SECRET=randomBytes(32).toString('hex');
process.env.MERCHANT_KEY_BASE64=randomBytes(32).toString('base64');
process.env.MFA_SECRETS='{}';
process.env.TELEGRAM_BOT_TOKEN='';
const { db } = await import('../src/db/index.ts');
const { storeTelegramIdentity } = await import('../src/services/storeTelegramIdentity.js');
const {default:User} = await import('../src/models/User.js');
const {default:Store} = await import('../src/models/Store.js');
const {default:Product} = await import('../src/models/Product.js');
const {default:Order} = await import('../src/models/Order.js');
const {confirmPaidOrder} = await import('../src/services/orderNotifications.js');
const {authenticate,issueSession,rotateSession,revokeAll,validPassword,setRotatedCookie,tokenStoreId} = await import('../src/utils/generateToken.js');
const {allowedOrigin,redact} = await import('../src/middleware/httpSecurity.js');
const {sealKey,openKey} = await import('../src/utils/merchantKeys.js');

test('browser origins, password policy and nested response filtering',()=>{
  assert.ok(allowedOrigin('http://localhost:3000'));
  assert.equal(allowedOrigin('https://unapproved.invalid'),false);
  assert.equal(validPassword('Test1!'),true);
  assert.equal(validPassword('Test១@'),true);
  for (const invalid of ['abc1!', 'abcde!', 'abcde1', 'abcd1 ', 'a'.repeat(71)+'1!']) {
    assert.equal(validPassword(invalid),false);
  }
  assert.equal(validPassword('a'.repeat(70)+'1!'),true);
  assert.equal(JSON.stringify({users:[{password:'private',paymentSettings:{cutluyApiKey:'private'}}]},redact),'{"users":[{"paymentSettings":{}}]}');
});

test('merchant credentials are bound to one store',()=>{
  const protectedKey=sealKey('example','one');
  assert.equal(openKey(protectedKey,'one'),'example');
  assert.throws(()=>openKey(protectedKey,'two'));
});

function response(){
  return {
    cookie(name,value,options){assert.ok(options.httpOnly);this.header=name+'='+value;},
    clearCookie(){}, status(code){this.code=code;return this;}, sendStatus(code){this.code=code;},
    json(data){this.data=data;}
  };
}

test('Express accepts a rotated cookie with the original PostgreSQL expiration',()=>{
  const res = Object.create(express.response);
  res.req = {};
  let header;
  res.append = (key,value) => { header = value; };
  setRotatedCookie(res,'amatak-refresh','test','2026-12-28 12:36:17.504+00');
  assert.match(header,/Expires=Mon, 28 Dec 2026 12:36:17 GMT/);
  assert.match(header,/HttpOnly/);
  assert.match(header,/SameSite=Strict/);
});

test('MFA, refresh rotation and password revocation',async t=>{
  const user={_id:'admin',role:'superadmin'};
  t.mock.method(User,'findById',()=>({select:()=>user}));
  const otp=new TOTP();
  process.env.MFA_SECRETS=JSON.stringify({admin:otp.secret.base32});
  const res=response();
  await issueSession({},res,user);
  assert.equal(res.code,401);
  const token=await issueSession({body:{otp:otp.generate()}},res,user);
  assert.equal(await authenticate(token),user);
  const header=res.header;
  const req={path:'/refresh',get:key=>key==='cookie'?header:'1'};
  const refreshed=response();
  await rotateSession(req,refreshed);
  assert.notEqual(refreshed.header,header);
  assert.equal(await authenticate(refreshed.data.token),user);
  const duplicate=response();
  await rotateSession(req,duplicate);
  assert.equal(duplicate.code,401);
  await revokeAll(user._id);
  assert.equal(await authenticate(token),null);
  assert.equal(await authenticate(refreshed.data.token),null);
});

test('customer and merchant sessions rotate and log out independently',async t=>{
  t.mock.method(storeTelegramIdentity, 'getScope', async () => null);
  const merchant={_id:'merchant-session',role:'store_admin'};
  const customer={_id:'customer-session',role:'customer',name:'Shopper',password:'never return'};
  t.mock.method(User,'findById',id=>({select:()=>id===customer._id?customer:merchant}));
  const a=response(), b=response();
  const adminToken=await issueSession({},a,merchant);
  const shopperToken=await issueSession({},b,customer);
  assert.notEqual(a.header.split('=')[0],b.header.split('=')[0]);
  const req={path:'/refresh',get:k=>({
    'X-Amatak-Session':'1','X-Amatak-Session-Type':'customer',
    cookie:a.header+'; '+b.header,
  })[k]};
  const refreshed=response();
  await rotateSession(req,refreshed);
  assert.equal(refreshed.data._id,customer._id);
  assert.equal(refreshed.data.password,undefined);
  b.header=refreshed.header;
  req.path='/logout';
  const out=response();
  await rotateSession(req,out);
  assert.equal(out.code,204);
  assert.equal(await authenticate(shopperToken),null);
  assert.equal(await authenticate(adminToken),merchant);
  await revokeAll(merchant._id);
});

test('customer refresh sessions remain isolated between storefronts',async t=>{
  t.mock.method(storeTelegramIdentity, 'getScope', async () => null);
  const customer={_id:'multi-store-customer',role:'customer',name:'Shopper'};
  t.mock.method(User,'findById',()=>({select:()=>customer}));
  const firstStore='0123456789abcdef01234567';
  const secondStore='abcdef0123456789abcdef01';
  const firstResponse=response(), secondResponse=response();
  const firstToken=await issueSession({body:{storeId:firstStore}},firstResponse,customer);
  const secondToken=await issueSession({body:{storeId:secondStore}},secondResponse,customer);
  assert.notEqual(firstResponse.header.split('=')[0],secondResponse.header.split('=')[0]);
  assert.equal(tokenStoreId(firstToken),firstStore);
  assert.equal(tokenStoreId(secondToken),secondStore);

  const refresh=(storeId,cookie)=>({
    path:'/refresh',
    get:key=>({
      'X-Amatak-Session':'1',
      'X-Amatak-Session-Type':'customer',
      'X-Amatak-Store-Id':storeId,
      cookie,
    })[key],
  });
  const wrongStore=response();
  await rotateSession(refresh(firstStore,secondResponse.header),wrongStore);
  assert.equal(wrongStore.code,401);

  const firstRefresh=response();
  await rotateSession(refresh(firstStore,firstResponse.header+'; '+secondResponse.header),firstRefresh);
  assert.equal(firstRefresh.data.storeId,firstStore);
  assert.equal(tokenStoreId(firstRefresh.data.token),firstStore);

  const secondRefresh=response();
  await rotateSession(refresh(secondStore,firstRefresh.header+'; '+secondResponse.header),secondRefresh);
  assert.equal(secondRefresh.data.storeId,secondStore);
  assert.equal(tokenStoreId(secondRefresh.data.token),secondStore);
});

test('PostgreSQL migration, password updates, tenant filters and payment replay',async t=>{
  const client=new PGlite();
  t.after(()=>client.close());
  const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
  await client.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  for(const {tag} of journal.entries) {
    await client.exec(readFileSync(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8'));
  }
  const access=await client.query(`select rowsecurity,
    has_table_privilege('anon',tablename::regclass,'SELECT,INSERT,UPDATE,DELETE') as anonymous,
    has_table_privilege('authenticated',tablename::regclass,'SELECT,INSERT,UPDATE,DELETE') as signed_in
    from (select rowsecurity, format('%I.%I',schemaname,tablename) as tablename from pg_tables
      where schemaname='private' and tablename in ('purchase_chats','purchase_alerts','stock_changes')) t`);
  assert.equal(access.rows.length,3);
  for (const row of access.rows) assert.deepEqual(row,{rowsecurity:true,anonymous:false,signed_in:false});
  await client.exec('SET ROLE amatak_runtime; SELECT 1 FROM private.purchase_chats, private.purchase_alerts LIMIT 0; RESET ROLE;');
  const isolated=drizzle(client);
  for(const method of ['select','insert','update','delete','transaction']) t.mock.method(db,method,isolated[method].bind(isolated));
  const owner=await User.create({name:'Test',role:'store_admin',password:'initial-test-secret'});
  const found=await User.findById(owner._id);
  assert.ok(await found.matchPassword('initial-test-secret'));
  found.password='new-test-secret';
  await found.save();
  const saved=await User.findById(owner._id);
  assert.notEqual(saved.password,'new-test-secret');
  assert.ok(await saved.matchPassword('new-test-secret'));
  assert.equal((await User.findById(owner.id).select('-password')).password,undefined);
  assert.equal(await User.findById('absent'),null);
  const store=new Store({ownerId:owner.id,slug:'first',name:'Test'});
  await store.save();

    // Telegram identity runtime creation check
    await client.exec('SET ROLE amatak_runtime');

    try {
      const telegramCustomerId = randomBytes(12).toString('hex');

      await client.query(
        'INSERT INTO public.users (id,name,role) VALUES ($1,$2,$3)',
        [telegramCustomerId, 'Telegram Test Customer', 'customer']
      );

      await client.query(`
        INSERT INTO private.store_telegram_identities
          (store_id,telegram_id,bot_id,user_id)
        VALUES ($1,$2,$3,$4)
      `, [store.id, '123456789', '987654321', telegramCustomerId]);

      const identity = await client.query(`
        SELECT store_id,telegram_id,bot_id,user_id
        FROM private.store_telegram_identities
        WHERE user_id=$1
      `, [telegramCustomerId]);

      assert.equal(identity.rows.length, 1);
      assert.equal(identity.rows[0].store_id, store.id);
      assert.equal(identity.rows[0].user_id, telegramCustomerId);

      console.log('Telegram identity runtime creation passed');
    } finally {
      await client.exec('RESET ROLE');
    }

  assert.equal(await Store.findOne({_id:store.id,ownerId:'different'}),null);
  const product=await Product.create({storeId:store.id,title:'Test',price:10,stock:20});
  const references = Array.from({ length: 100 }, () => ({ items: [{ productId: product.id }, { productId: 'missing' }] }));
  const originalFind = Product.find;
  let reads = 0;
  try {
    Product.find = filter => { reads++; return originalFind(filter); };
    await Order.populate(references, {path:'items.productId', select:'title'});
    assert.equal(reads, 1);
    assert.deepEqual(references[0].items[0].productId, { _id: product.id, title: 'Test' });
    assert.equal(references[0].items[1].productId, 'missing');
    assert.notEqual(references[0].items[0].productId, references[99].items[0].productId);
  } finally {
    Product.find = originalFind;
  }
  const order=new Order({storeId:store.id,totalAmount:20,items:[{productId:product.id,price:10,quantity:2}]});
  await order.save();
  assert.equal((await Order.findById(order.id)).items.length,1);
  const merchant=await User.create({name:'Second owner',role:'store_admin'});
  const second=await Store.create({ownerId:merchant.id,slug:'second',name:'Second'});
  const {getStores,updateStore,getStoreCustomers,updatePaymentSettings}=await import('../src/controllers/storeController.js');
  const {deleteProduct,updateProduct}=await import('../src/controllers/productController.js');
  const {updateOrderStatus, createOrderAndGenerateQR}=await import('../src/controllers/orderController.js');
  const crossStoreCheckout=response();
  await createOrderAndGenerateQR({
    user:{_id:'customer-session',role:'customer'},
    authStoreId:store.id,
    body:{storeId:second.id,items:[]},
  },crossStoreCheckout);
  assert.equal(crossStoreCheckout.code,403);
  assert.equal(crossStoreCheckout.data.code,'STORE_SESSION_MISMATCH');
  const {default:SubscriptionPlan}=await import('../src/models/SubscriptionPlan.js');
  const freePlan = await SubscriptionPlan.create({ name:'Free', nameKm:'Free', price:0, durationDays:30, maxProducts:20, maxCategories:5, maxOrders:50 });
  async function checkout(user, orderSource) {
    const result = response();
    await createOrderAndGenerateQR({ user, body: { storeId: store.id, items: [], orderSource, paymentMethod: orderSource === 'POS' ? 'CASH' : 'KHQR' } }, result);
    return result;
  }
  // Online checkout requires an authenticated customer.
  const guestCheckout = await checkout(undefined);
  assert.equal(guestCheckout.code, 401);
  assert.equal(guestCheckout.data.code, 'CUSTOMER_LOGIN_REQUIRED');

  const merchantCheckout = await checkout(merchant);
  assert.equal(merchantCheckout.code, 403);
  assert.equal(merchantCheckout.data.code, 'CUSTOMER_ACCOUNT_REQUIRED');

  // Authenticated customers still reach checkout validation.
  const telegramRequired = await checkout({
    _id: 'customer-session',
    role: 'customer'
  });
  assert.equal(telegramRequired.code, 400);
  assert.equal(telegramRequired.data.code, 'FREE_PLAN_TELEGRAM_REQUIRED');

  // POS remains restricted to the store owner.
  for (const user of [undefined, merchant]) {
    assert.equal((await checkout(user, 'POS')).code, 403);
  }
  assert.match((await checkout(owner, 'POS')).data.message, /at least one item/);
  const listing=response();
  await getStores({user:merchant},listing);
  assert.deepEqual(listing.data.map(s=>s._id),[second.id]);
  for(const [handler,id] of [[updateStore,store.id],[getStoreCustomers,store.id],[updatePaymentSettings,store.id],
    [deleteProduct,product.id],[updateProduct,product.id],[updateOrderStatus,order.id]]) {
    const result=response();
    await handler({user:merchant,params:{id},body:{name:'Changed',price:5,orderStatus:'CANCELLED'}},result);
    assert.ok([401,403].includes(result.code),handler.name+' must deny another merchant');
  }
  assert.equal((await Store.findById(store.id)).name,'Test');
  assert.equal((await Product.findById(product.id)).price,10);
  const notify=t.mock.fn();
  await Promise.all([1,2].map(()=>confirmPaidOrder(order,undefined,notify)));
  assert.equal(notify.mock.callCount(),1);
  const { getStoreAnalytics } = await import('../src/controllers/analyticsController.js');
  const { getSalesReport } = await import('../src/controllers/salesReportController.js');
  const { getStoreSlugByDomain } = await import('../src/controllers/storeController.js');
  const dashboard = response();
  await getStoreAnalytics({ user: owner, query: { days: '90' } }, dashboard);
  assert.equal(dashboard.data.usage?.name, 'Free');
  assert.equal(dashboard.data.chartData.length, 7);
  assert.deepEqual(dashboard.data.usage.transactions, { used: 1, limit: 50 });
  assert.deepEqual(dashboard.data.usage.products, { used: 1, limit: 20 });
  const blocked = response();
  await getSalesReport({ user: owner, query: {} }, blocked);
  assert.equal(blocked.data.code, 'PLAN_ANALYTICS');
  await SubscriptionPlan.updateOne({ _id: freePlan._id }, { $set: { hasAnalytics: true } });
  const detailed = response();
  const counts = t.mock.method(Order, 'countDocuments');
  const orderReads = t.mock.method(Order, 'find');
  await getStoreAnalytics({ user: owner, query: {} }, detailed);
  assert.equal(orderReads.mock.callCount(), 0,
    'Dashboard must avoid loading all orders through the compatibility layer');
  orderReads.mock.restore();
  assert.equal(counts.mock.callCount(), 0, 'Dashboard reuses paid rows for the UTC monthly count');
  counts.mock.restore();
  assert.deepEqual(detailed.data.usage.transactions, { used: 1, limit: 50 });
  assert.equal(detailed.data.totalRevenue, 20);
  assert.equal(detailed.data.totalOrders, 1);
  assert.equal(detailed.data.totalCustomers, 1);
  assert.equal(detailed.data.chartData.reduce((sum, day) => sum + day.revenue, 0), 20);
  assert.equal(detailed.data.recentOrders[0].items[0].productId.title, 'Test');
  assert.equal(detailed.data.topProducts[0]._id.title, 'Test');
  assert.equal(detailed.data.topProducts[0].totalQuantitySold, 2);
  assert.equal(detailed.data.topProducts[0].totalRevenueGenerated, 20);
  assert.equal(await Order.countDocuments({ storeId: second.id }), 0);
  const freeReport = response();
  await getSalesReport({ user: owner, query: {} }, freeReport);
  assert.ok(freeReport.data.daily, 'Unassigned stores inherit Free report access');
  const domain = 'example.invalid';
  const denied = response();
  await updateStore({ user: owner, params: { id: store.id }, body: { customDomain: domain } }, denied);
  assert.equal(denied.data.code, 'PLAN_DOMAIN');
  const premium = await SubscriptionPlan.create({ name:'Premium', nameKm:'Premium', price:29.99,
    durationDays:30, maxProducts:999, maxCategories:99, maxOrders:999, hasAnalytics:true, hasCustomDomain:true });
  const active = { planId: premium.id, expiresAt: new Date(Date.now()+86400000).toISOString(), isActive:true };
  await Store.updateOne({ _id: store.id }, { $set:{ plan:active, customDomain:domain } });
  assert.equal((await checkout({ _id: 'customer-session', role: 'customer' })).code, 400); // Reaches payment setup or item validation.
  const unlocked = response();
  await getSalesReport({ user: owner, query: {} }, unlocked);
  assert.ok(unlocked.data.daily, JSON.stringify(unlocked.data));
  const resolved = response();
  await getStoreSlugByDomain({ params: { domain } }, resolved);
  assert.equal(resolved.data.slug, 'first');
  await Store.updateOne({ _id:store.id }, { $set:{ plan:{ ...active, expiresAt:'2025-01-01T00:00:00Z' } } });
  assert.equal((await checkout({ _id: 'customer-session', role: 'customer' })).data.code, 'FREE_PLAN_TELEGRAM_REQUIRED');
  const expired = response();
  await getStoreSlugByDomain({ params:{ domain } }, expired);
  assert.equal(expired.code, 404);
  const afterExpiry = response();
  await getStoreAnalytics({ user:owner, query:{} }, afterExpiry);
  assert.equal(afterExpiry.data.usage.name,'Free');
  assert.equal(afterExpiry.data.usage.expired,true);
  assert.equal(afterExpiry.data.usage.products.used,1);

  assert.equal((await client.query('SELECT * FROM private.payment_events')).rows.length,2);
  const { purchaseChat, pairPurchaseChat, deliverPurchaseAlerts } = await import('../src/services/purchaseAlerts.js');
  const query = async (parts,...values) => (await client.query(
    parts.reduce((sql,part,index)=>sql+'$'+index+part),values
  )).rows;
  const admin = await User.create({name:'Platform admin',role:'superadmin'});
  const chat = { ...response(), set() {} };
  const oldToken = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN='fake';
  try {
    await purchaseChat({user:admin,method:'POST',body:{action:'connect'}},chat,query);
  } finally { process.env.TELEGRAM_BOT_TOKEN=oldToken; }
  const key = chat.data.url.split('alerts_')[1];
  const bot = { sendMessage:t.mock.fn(async()=>{}) };
  const msg = {chat:{type:'private',id:123456},from:{id:123456}};
  await pairPurchaseChat(key,{ ...msg, chat:{type:'group',id:-123} },bot,query);
  assert.equal(bot.sendMessage.mock.callCount(),0);
  await pairPurchaseChat(key,msg,bot,query);
  await pairPurchaseChat(key,msg,bot,query);
  assert.equal(bot.sendMessage.mock.callCount(),1);
  const code = bot.sendMessage.mock.calls[0].arguments[1].match(/\d{6}/)[0];
  await purchaseChat({user:admin,method:'POST',body:{code:'000000'}},chat,query);
  assert.equal(chat.code,400);
  await purchaseChat({user:admin,method:'POST',body:{code}},chat,query);
  assert.equal(chat.data.ending,'3456');
  const send = t.mock.fn(async()=>{});
  await client.query("insert into subscription_payments(id,store_id,plan_id,amount,currency,billing_cycle,md5_hash,status) values ('bill',$1,$2,29.99,'USD','monthly','test','PENDING')",[store.id,premium.id]);
  await deliverPurchaseAlerts('bill',query,send);
  assert.equal(send.mock.callCount(),0);
  await client.exec("update subscription_payments set status='PAID',paid_at=now() where id='bill'");
  await deliverPurchaseAlerts('bill',query,send);
  await deliverPurchaseAlerts(null,query,send);
  assert.equal(send.mock.callCount(),1);
  const [destination, text, opts] = send.mock.calls[0].arguments;
  assert.equal(destination,'123456');
  assert.match(text,/29.99 USD/);
  assert.equal(new URL(opts.reply_markup.inline_keyboard.at(-1)[0].url).searchParams.get('paymentStore'),store.id);
  await client.exec("update private.purchase_alerts set sent_at=null,retry_at=now()");
  await deliverPurchaseAlerts(null,query,async()=>{ throw new Error('offline'); });
  await deliverPurchaseAlerts(null,query,send);
  assert.equal(send.mock.callCount(),1);
  await client.exec("update private.purchase_alerts set retry_at=now()");
  await deliverPurchaseAlerts(null,query,send);
  assert.equal(send.mock.callCount(),2);
  await purchaseChat({user:admin,method:'DELETE'},chat,query);
  await deliverPurchaseAlerts(null,query,send);
  assert.equal(send.mock.callCount(),2);
  assert.equal((await Product.findById(product.id)).stock,18);
  assert.equal((await client.query('SELECT * FROM private.payment_events')).rows.length,4);
  const {merchantRouter}=await import('../src/routes/merchantTools.js');
  query.begin = fn => fn(query);
  const router = merchantRouter(query);
  const call = async (user,url,ids) => {
    const token = await issueSession({},response(),user);
    return new Promise((resolve,reject)=>{
      const req={url,method:ids?'PUT':'GET',get:()=> 'Bearer '+token,query:{},body:{ids}};
      router.handle(req,{locals:{},set(){return this},json:resolve,sendStatus:resolve},reject);
    });
  };
  await client.exec('set role amatak_runtime');
  await client.query('update products set stock=3 where id=$1',[product.id]);
  const stale=response();
  await updateProduct({user:owner,params:{id:product.id},body:{stock:19,expectedStock:18}},stale);
  assert.equal(stale.code,409);
  assert.equal((await Product.findById(product.id)).stock,3);
  const validUpdate=response();
  await updateProduct({user:owner,params:{id:product.id},body:{stock:2,expectedStock:3}},validUpdate);
  assert.equal(validUpdate.data.stock,2);
  for (const isBestSeller of [true, false]) {
    const flagUpdate = response();
    await updateProduct({user:owner,params:{id:product.id},body:{isBestSeller}},flagUpdate);
    assert.equal((await Product.findById(product.id)).isBestSeller,isBestSeller);
  }
  const {translationCache}=await import('../src/controllers/translateController.js');
  const translations=translationCache(query);
  await translations.put(owner.id,'sample','សៀវភៅ');
  assert.equal(await translations.get(owner.id,'sample'),'សៀវភៅ');
  assert.equal(await translations.get(merchant.id,'sample'),undefined);
  const history=await call(owner,'/stock');
  assert.equal(history[1].old_stock,18);
  assert.equal(history[1].new_stock,3);
  assert.equal(history[0].new_stock,2);
  assert.equal((await call(owner,'/dashboard')).low[0].id,product.id);
  assert.equal((await call(owner,'/catalog'))[0].id,product.id);
  assert.ok((await call(owner,'/payments')).some(p=>p.id==='bill'));
  for(const path of ['/stock','/payments','/catalog']) assert.deepEqual(await call(merchant,path),[]);
  const sessions = await call(owner,'/sessions');
  assert.ok(sessions.some(row=>row.current && row.active));
  assert.ok(sessions.every(row=>!row.hash && !row.sid));

  // Atomic order cancellation and stock restoration.
  const stockBeforeCancel = (await Product.findById(product.id)).stock;

  const cancelled = response();
  await updateOrderStatus({
    user: owner,
    params: { id: order.id },
    body: { orderStatus: 'CANCELLED' }
  }, cancelled);

  assert.equal(cancelled.data.orderStatus, 'CANCELLED');
  assert.equal(cancelled.data.stockDeducted, false);
  assert.equal((await Order.findById(order.id)).stockDeducted, false);
  assert.equal((await Product.findById(product.id)).stock, stockBeforeCancel + 2);

  // Repeated cancellation must not restore stock twice.
  const repeated = response();
  await updateOrderStatus({
    user: owner,
    params: { id: order.id },
    body: { orderStatus: 'CANCELLED' }
  }, repeated);

  assert.equal((await Product.findById(product.id)).stock, stockBeforeCancel + 2);

  // Cancelled orders must not reopen.
  const reopened = response();
  await updateOrderStatus({
    user: owner,
    params: { id: order.id },
    body: { orderStatus: 'PROCESSING' }
  }, reopened);

  assert.equal(reopened.code, 409);

  // Cancellation must roll back if stock restoration fails.
  await Product.findOneAndUpdate(
    { _id: product.id, storeId: store.id, stock: { $gte: 2 } },
    { $inc: { stock: -2 } },
    { new: true }
  );
  const rollbackOrder = await Order.create({
    inventoryState: 'DEDUCTED',
    inventoryDeductions: { [product.id]: 2 },
    storeId: store.id,
    totalAmount: 20,
    paymentStatus: 'PAID',
    orderStatus: 'PROCESSING',
    stockDeducted: true,
    items: [{ productId: product.id, price: 10, quantity: 2 }]
  });

  const stockBeforeRollback = (await Product.findById(product.id)).stock;
  const originalStockUpdate = Product.findOneAndUpdate;

  try {
    Product.findOneAndUpdate = async () => {
      throw new Error('Simulated inventory restoration failure');
    };

    const failedCancel = response();
    await updateOrderStatus({
      user: owner,
      params: { id: rollbackOrder.id },
      body: { orderStatus: 'CANCELLED' }
    }, failedCancel);

    assert.equal(failedCancel.code, 500);
  } finally {
    Product.findOneAndUpdate = originalStockUpdate;
  }

  const rolledBack = await Order.findById(rollbackOrder.id);
  assert.equal(rolledBack.orderStatus, 'PROCESSING');
  assert.equal(rolledBack.stockDeducted, true);

  assert.equal(
    (await Product.findById(product.id)).stock,
    stockBeforeRollback
  );

  assert.equal((await Order.findById(order.id)).orderStatus, 'CANCELLED');
  assert.equal(stockBeforeRollback, stockBeforeCancel);
  assert.equal((await Product.findById(product.id)).stock, stockBeforeRollback);

  // Concurrent cancellations must restore inventory only once.
  const concurrentStockBefore = (await Product.findById(product.id)).stock;

  const cancelResults = await Promise.all(
    [1, 2].map(async () => {
      const result = response();

      await updateOrderStatus({
        user: owner,
        params: { id: rollbackOrder.id },
        body: { orderStatus: 'CANCELLED' }
      }, result);

      return result;
    })
  );

  assert.ok(cancelResults.some(
    result => result.data?.orderStatus === 'CANCELLED'
  ));

  const concurrentCancelled = await Order.findById(rollbackOrder.id);

  assert.equal(concurrentCancelled.orderStatus, 'CANCELLED');
  assert.equal(concurrentCancelled.stockDeducted, false);

  assert.equal(
    (await Product.findById(product.id)).stock,
    concurrentStockBefore + 2
  );



  await client.query("insert into categories(id,store_id,name,slug) values ('a',$1,'a','a'),('b',$1,'b','b')",[store.id]);
  const ids=(await client.query('select id from categories where store_id=$1 order by id desc',[store.id])).rows.map(c=>c.id);
  assert.equal(await call(merchant,'/categories',ids),409);
  assert.equal(await call(owner,'/categories',ids),204);
  assert.deepEqual((await client.query('select id from categories where store_id=$1 order by position',[store.id])).rows.map(c=>c.id),ids);
  // Inventory accounting regression tests.
  const limitedProduct = await Product.create({
    storeId: store.id, title: 'Limited stock test', price: 10, stock: 2
  });

  const shortageOrder = await Order.create({
    storeId: store.id,
    totalAmount: 30,
    items: [{ productId: limitedProduct.id, price: 10, quantity: 3 }]
  });

  await confirmPaidOrder(shortageOrder, undefined, () => {});
  const shortage = await Order.findById(shortageOrder.id);

  assert.equal(shortage.paymentStatus, 'PAID');
  assert.equal(shortage.inventoryState, 'REVIEW_REQUIRED');
  assert.deepEqual(shortage.inventoryDeductions, {});
  assert.equal((await Product.findById(limitedProduct.id)).stock, 2);

  await confirmPaidOrder(shortageOrder, undefined, () => {});
  assert.equal((await Product.findById(limitedProduct.id)).stock, 2);

  const legacyOrder = await Order.create({
    storeId: store.id,
    totalAmount: 30,
    paymentStatus: 'PAID',
    orderStatus: 'PROCESSING',
    stockDeducted: true,
    items: [{ productId: limitedProduct.id, price: 10, quantity: 3 }]
  });

  const legacyCancel = response();
  await updateOrderStatus({
    user: owner,
    params: { id: legacyOrder.id },
    body: { orderStatus: 'CANCELLED' }
  }, legacyCancel);

  assert.equal(legacyCancel.code, 409);
  assert.equal((await Product.findById(limitedProduct.id)).stock, 2);
  assert.equal((await Order.findById(legacyOrder.id)).orderStatus, 'PROCESSING');

  console.log('Inventory shortage and historical restoration tests passed');

  // Verified late payments must not reopen cancelled orders.
  const lateOrder = await Order.create({
    storeId: store.id,
    totalAmount: 30,
    paymentStatus: 'FAILED',
    orderStatus: 'CANCELLED',
    stockDeducted: false,
    items: [{ productId: limitedProduct.id, price: 10, quantity: 3 }]
  });

  const lateStockBefore = (await Product.findById(limitedProduct.id)).stock;
  const lateNotify = t.mock.fn();

  await Promise.all([1, 2].map(() =>
    confirmPaidOrder(lateOrder, undefined, lateNotify)
  ));

  const reconciled = await Order.findById(lateOrder.id);
  assert.equal(reconciled.paymentStatus, 'PAID');
  assert.equal(reconciled.orderStatus, 'CANCELLED');
  assert.equal(reconciled.inventoryState, 'REVIEW_REQUIRED');
  assert.equal(reconciled.stockDeducted, false);
  assert.equal(lateNotify.mock.callCount(), 1);
  assert.equal((await Product.findById(limitedProduct.id)).stock, lateStockBefore);

  const { paidOrderPage: reviewOrderPage } = await import('../src/db/storePages.js');
  const merchantReviewPage = await reviewOrderPage(store.id, 1, 1000);
  assert.ok(merchantReviewPage.orders.some(o => o._id === lateOrder.id));
  assert.ok(!merchantReviewPage.orders.some(o => o._id === order.id));
  const otherMerchantStore = await Store.findOne({ ownerId: merchant.id });
  assert.ok(otherMerchantStore);
  assert.notEqual(otherMerchantStore.id, store.id);
  const otherMerchantPage = await reviewOrderPage(otherMerchantStore.id, 1, 1000);
  assert.ok(!otherMerchantPage.orders.some(o => o._id === lateOrder.id));

  console.log('Late payment reconciliation tests passed');

  // Orders requiring inventory review must not be fulfilled.
  for (const nextStatus of ['SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED']) {
    const blocked = response();
    await updateOrderStatus({
      user: owner,
      params: { id: shortageOrder.id },
      body: { orderStatus: nextStatus }
    }, blocked);

    assert.equal(blocked.code, 409);
    assert.equal(blocked.data.code, 'INVENTORY_REVIEW_REQUIRED');
  }

  const blockedOrder = await Order.findById(shortageOrder.id);
  assert.equal(blockedOrder.paymentStatus, 'PAID');
  assert.equal(blockedOrder.orderStatus, 'PROCESSING');
  assert.equal(blockedOrder.inventoryState, 'REVIEW_REQUIRED');
  assert.equal((await Product.findById(limitedProduct.id)).stock, 2);

  console.log('Inventory fulfillment protection tests passed');
  const { resolveInventory } = await import('../src/controllers/inventoryResolution.js');
  async function resolveReview(id, user = owner, action = 'retry', confirmed = false) {
    const result = response();
    await resolveInventory({ params: { id }, user, body: { action, confirmed } }, result);
    return result;
  }
  assert.equal((await resolveReview(shortage.id, merchant)).code, 404);
  assert.equal((await resolveReview(shortage.id, admin)).code, 403);
  assert.equal((await resolveReview(lateOrder.id)).code, 409);
  assert.equal((await resolveReview(shortage.id)).data.code, 'INSUFFICIENT_STOCK');
  assert.equal((await Order.findById(shortage.id)).inventoryState, 'REVIEW_REQUIRED');
  assert.equal((await resolveReview(shortage.id, owner, 'fulfilled')).code, 400);
  assert.equal((await resolveReview(shortage.id, owner, 'fulfilled', true)).code, 200);
  const closedReview = await Order.findById(shortage.id);
  assert.equal(closedReview.orderStatus, 'COMPLETED');
  assert.equal(closedReview.inventoryResolution.actor, owner.id);
  assert.deepEqual(closedReview.inventoryDeductions, {});
  assert.equal((await resolveReview(shortage.id)).code, 409);
  assert.equal((await Product.findById(limitedProduct.id)).stock, 2);

  const pair = [limitedProduct, await Product.create({
    storeId: store.id, title: 'Second review item', price: 10, stock: 2
  })].sort((a,b) => a.id.localeCompare(b.id));
  const retryOrder = await Order.create({
    storeId: store.id, paymentStatus: 'PAID', orderStatus: 'PROCESSING',
    inventoryState: 'REVIEW_REQUIRED', stockDeducted: true, totalAmount: 50,
    inventoryDeductions: { [pair[0].id]: 1 },
    items: pair.map((p,i) => ({ productId: p.id, price: 10, quantity: i + 2 }))
  });
  assert.equal((await resolveReview(retryOrder.id)).data.code, 'INSUFFICIENT_STOCK');
  assert.equal((await Product.findById(pair[0].id)).stock, 2);
  await Product.findByIdAndUpdate(pair[1].id, { $inc: { stock: 2 } });
  const attempts = await Promise.all([resolveReview(retryOrder.id), resolveReview(retryOrder.id)]);
  assert.deepEqual(attempts.map(r => r.code).sort(), [200, 409]);
  const retried = await Order.findById(retryOrder.id);
  assert.equal(retried.inventoryState, 'DEDUCTED');
  assert.deepEqual(retried.inventoryDeductions, { [pair[0].id]: 2, [pair[1].id]: 3 });
  for (const p of pair) assert.equal((await Product.findById(p.id)).stock, 1);


  // Deleting an ordered product reports 409 PRODUCT_IN_ORDERS instead of 500.
  const orderedDelete=response();
  await deleteProduct({user:owner,params:{id:product.id}},orderedDelete);
  assert.equal(orderedDelete.code,409);
  assert.equal(orderedDelete.data.code,'PRODUCT_IN_ORDERS');
  assert.ok(await Product.findById(product.id));
  // Deleting an unreferenced product succeeds under amatak_runtime and cascades favorites.
  const unused=await Product.create({storeId:store.id,title:'Unused',price:5,stock:1});
  await client.query('insert into user_favorites(user_id,product_id) values ($1,$2)',[owner.id,unused.id]);
  const unusedDelete=response();
  await deleteProduct({user:owner,params:{id:unused.id}},unusedDelete);
  assert.equal(unusedDelete.data.message,'Product removed');
  assert.equal(await Product.findById(unused.id),null);
  await client.exec('reset role');
});

test('uploads require matching image data and preserve proportions', async () => {
  const { default: sharp } = await import('sharp');
  const { validatedImage } = await import('../src/utils/imageUpload.js');

  async function checkImage(width, height, type, expectedWidth, expectedHeight) {
    const png = await sharp({
      create: { width, height, channels: 3, background: 'white' }
    }).png().toBuffer();

    const output = await validatedImage(png, 'image/png', type);
    const meta = await sharp(output).metadata();

    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, expectedWidth);
    assert.equal(meta.height, expectedHeight);
  }

  // Profile and store logo
  await checkImage(200, 200, 'profile', 150, 150);
  await checkImage(400, 200, 'storeLogo', 150, 75);

  // Fashion portrait
  await checkImage(1200, 1600, 'product', 600, 800);

  // Landscape
  await checkImage(1600, 800, 'product', 800, 400);
  await checkImage(800, 400, 'product', 800, 400);

  // Square product
  await checkImage(1200, 1200, 'product', 800, 800);

  // Small image: no enlargement
  await checkImage(300, 400, 'product', 300, 400);

  // Banner
  await checkImage(1600, 600, 'banner', 800, 300);

  // Security validation
  const png = await sharp({
    create: {
      width: 200,
      height: 200,
      channels: 3,
      background: 'white'
    }
  }).png().toBuffer();

  await assert.rejects(validatedImage(png, 'image/jpeg'));
  await assert.rejects(
    validatedImage(Buffer.from('not an image'), 'image/png')
  );
});

test('Telegram customer sessions enforce assigned store', async t => {
  const customer = {
    _id: 'telegram-scoped-customer',
    role: 'customer',
    name: 'Telegram Customer'
  };

  const assignedStore = '0123456789abcdef01234567';
  const otherStore = 'abcdef0123456789abcdef01';

  const scope = {
    store_id: assignedStore,
    bot_id: '123456789'
  };

  t.mock.method(
    storeTelegramIdentity,
    'getScope',
    async id => id === customer._id ? scope : null
  );

  t.mock.method(User, 'findById', () => ({
    select: () => customer
  }));

  const wrong = response();

  await issueSession(
    { body: { storeId: otherStore } },
    wrong,
    customer
  );

  assert.equal(wrong.code, 403);
  assert.equal(wrong.header, undefined);

  const unscoped = response();

  await issueSession({}, unscoped, customer);

  assert.equal(unscoped.code, 403);

  const valid = response();

  const token = await issueSession(
    { body: { storeId: assignedStore } },
    valid,
    customer
  );

  assert.equal(typeof token, 'string');
  assert.equal(tokenStoreId(token), assignedStore);
  assert.equal(await authenticate(token), customer);

  const refresh = (storeId, cookie) => ({
    path: '/refresh',
    get: key => ({
      'X-Amatak-Session': '1',
      'X-Amatak-Session-Type': 'customer',
      'X-Amatak-Store-Id': storeId,
      cookie
    })[key]
  });

  const wrongRefresh = response();

  await rotateSession(
    refresh(otherStore, valid.header),
    wrongRefresh
  );

  assert.equal(wrongRefresh.code, 401);

  const validRefresh = response();

  await rotateSession(
    refresh(assignedStore, valid.header),
    validRefresh
  );

  assert.equal(validRefresh.data.storeId, assignedStore);
  assert.equal(await authenticate(validRefresh.data.token), customer);

  // A changed identity scope must invalidate the previous token.
  scope.store_id = otherStore;

  assert.equal(await authenticate(token), null);

  const revokedScope = response();

  await rotateSession(
    refresh(assignedStore, validRefresh.header),
    revokedScope
  );

  assert.equal(revokedScope.code, 403);

  await revokeAll(customer._id);
});

test('Telegram private table permissions', async t => {
  const client = new PGlite();
  t.after(() => client.close());

  const journal = JSON.parse(readFileSync(
    new URL('../drizzle/meta/_journal.json', import.meta.url)
  ));

  await client.exec('CREATE ROLE anon; CREATE ROLE authenticated;');

  for (const { tag } of journal.entries) {
    await client.exec(readFileSync(
      new URL('../drizzle/' + tag + '.sql', import.meta.url),
      'utf8'
    ));
  }

  const tables = [
    'private.telegram_mini_app_replays',
    'private.store_telegram_identities'
  ];

  for (const table of tables) {
    for (const role of ['anon', 'authenticated']) {
      for (const permission of ['SELECT','INSERT','UPDATE','DELETE']) {
        const result = await client.query(
          'SELECT has_table_privilege($1,$2,$3) AS allowed',
          [role, table, permission]
        );

        assert.equal(result.rows[0].allowed, false);
      }
    }

    const result = await client.query(
      'SELECT relrowsecurity AS enabled FROM pg_class WHERE oid=$1::regclass',
      [table]
    );

    assert.equal(result.rows[0].enabled, true);
  }

  await client.exec('SET ROLE amatak_runtime');

  await client.exec(`
    INSERT INTO private.telegram_mini_app_replays
      (signature_hash, expires_at)
    VALUES ('test-signature', now() + interval '5 minutes')
  `);

  const replay = await client.query(`
    SELECT signature_hash
    FROM private.telegram_mini_app_replays
  `);

  assert.equal(replay.rows.length, 1);

  await client.exec(`
    DELETE FROM private.telegram_mini_app_replays
    WHERE signature_hash='test-signature'
  `);

  const identities = await client.query(`
    SELECT store_id, bot_id, user_id
    FROM private.store_telegram_identities
  `);

  assert.equal(identities.rows.length, 0);

  for (const table of tables) {
    const result = await client.query(
      'SELECT has_table_privilege(current_user,$1,$2) AS allowed',
      [table, 'UPDATE']
    );

    assert.equal(result.rows[0].allowed, false);
  }

  const identityPermissions = await client.query(`
    SELECT
      has_table_privilege(current_user,
        'private.store_telegram_identities','INSERT') AS can_insert,
      has_table_privilege(current_user,
        'private.store_telegram_identities','DELETE') AS can_delete
  `);

  assert.equal(identityPermissions.rows[0].can_insert, true);
  assert.equal(identityPermissions.rows[0].can_delete, false);

  await client.exec('RESET ROLE');
});


test('Merchant Telegram customer permission restrictions', async () => {
  const { requireTrustedCustomer, authorize } =
    await import('../src/middlewares/authMiddleware.js');

  const response = () => ({
    code: 200,
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    }
  });

  const restricted = {
    user: { role: 'customer' },
    merchantTelegramCustomer: true
  };

  let allowed = false;
  const blocked = response();

  requireTrustedCustomer(restricted, blocked, () => {
    allowed = true;
  });

  assert.equal(allowed, false);
  assert.equal(blocked.code, 403);
  assert.equal(blocked.data.code, 'TRUSTED_AUTH_REQUIRED');

  const adminResponse = response();

  authorize('store_admin', 'superadmin')(
    restricted,
    adminResponse,
    () => { allowed = true; }
  );

  assert.equal(allowed, false);
  assert.equal(adminResponse.code, 403);

  requireTrustedCustomer(
    {
      user: { role: 'customer' },
      merchantTelegramCustomer: false
    },
    response(),
    () => { allowed = true; }
  );

  assert.equal(allowed, true);
});


test('Merchant Telegram default-deny API protection', async t => {
  const { protect, protectShopping } =
    await import('../src/middlewares/authMiddleware.js');

  const { issueSession } =
    await import('../src/utils/generateToken.js');

  const { storeTelegramIdentity } =
    await import('../src/services/storeTelegramIdentity.js');

  const { default: User } =
    await import('../src/models/User.js');

  const storeId = 'a'.repeat(24);
  const userId = 'b'.repeat(24);

  const user = {
    _id: userId,
    role: 'customer',
    name: 'Telegram Test Customer'
  };

  let scope = { store_id: storeId };

  t.mock.method(storeTelegramIdentity, 'getScope', async () => scope);

  t.mock.method(User, 'findById', () => ({
    select: async () => user
  }));

  const response = () => ({
    code: 200,
    cookie() { return this; },
    clearCookie() { return this; },
    status(code) { this.code = code; return this; },
    sendStatus(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; }
  });

  const token = await issueSession({
    body: { storeId },
    headers: { 'x-amatak-store-id': storeId },
    get: name => name.toLowerCase() === 'x-amatak-store-id'
      ? storeId
      : undefined
  }, response(), user);

  assert.equal(typeof token, 'string');

  const run = async middleware => {
    const req = {
      get: name => name.toLowerCase() === 'authorization'
        ? 'Bearer ' + token
        : undefined
    };

    const res = response();
    let allowed = false;

    await middleware(req, res, error => {
      if (error) throw error;
      allowed = true;
    });

    return { req, res, allowed };
  };

  const denied = await run(protect);
  assert.equal(denied.allowed, false);
  assert.equal(denied.res.code, 403);
  assert.equal(denied.res.data.code, 'TRUSTED_AUTH_REQUIRED');

  const shopping = await run(protectShopping);
  assert.equal(shopping.allowed, true);
  assert.equal(shopping.req.merchantTelegramCustomer, true);
  assert.equal(shopping.req.authStoreId, storeId);

  scope = { store_id: 'c'.repeat(24) };

  const wrongStore = await run(protectShopping);
  assert.equal(wrongStore.allowed, false);
  assert.ok([401, 403].includes(wrongStore.res.code));

  scope = null;

  const normalCustomer = await run(protect);
  assert.equal(normalCustomer.allowed, true);
  assert.equal(normalCustomer.req.merchantTelegramCustomer, false);
});
