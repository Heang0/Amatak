import test from 'node:test';
import assert from 'node:assert/strict';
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
const {default:User} = await import('../src/models/User.js');
const {default:Store} = await import('../src/models/Store.js');
const {default:Product} = await import('../src/models/Product.js');
const {default:Order} = await import('../src/models/Order.js');
const {confirmPaidOrder} = await import('../src/services/orderNotifications.js');
const {authenticate,issueSession,rotateSession,revokeAll,validPassword} = await import('../src/utils/generateToken.js');
const {allowedOrigin,redact} = await import('../src/middleware/httpSecurity.js');
const {sealKey,openKey} = await import('../src/utils/merchantKeys.js');

test('browser origins, password policy and nested response filtering',()=>{
  assert.ok(allowedOrigin('http://localhost:3000'));
  assert.equal(allowedOrigin('https://unapproved.invalid'),false);
  assert.equal(validPassword('short'),false);
  assert.equal(validPassword('a'.repeat(73)),false);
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

test('PostgreSQL migration, password updates, tenant filters and payment replay',async t=>{
  const client=new PGlite();
  t.after(()=>client.close());
  const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
  for(const {tag} of journal.entries) {
    await client.exec(readFileSync(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8'));
  }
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
  assert.equal(await Store.findOne({_id:store.id,ownerId:'different'}),null);
  const product=await Product.create({storeId:store.id,title:'Test',price:10,stock:20});
  const order=new Order({storeId:store.id,totalAmount:20,items:[{productId:product.id,price:10,quantity:2}]});
  await order.save();
  assert.equal((await Order.findById(order.id)).items.length,1);
  const merchant=await User.create({name:'Second owner',role:'store_admin'});
  const second=await Store.create({ownerId:merchant.id,slug:'second',name:'Second'});
  const {getStores,updateStore,getStoreCustomers,updatePaymentSettings}=await import('../src/controllers/storeController.js');
  const {deleteProduct,updateProduct}=await import('../src/controllers/productController.js');
  const {updateOrderStatus}=await import('../src/controllers/orderController.js');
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
  assert.equal((await Product.findById(product.id)).stock,18);
  assert.equal((await client.query('SELECT * FROM private.payment_events')).rows.length,2);
});

test('uploads require matching image data and are resized',async()=>{
  const {default:sharp}=await import('sharp');
  const {validatedImage}=await import('../src/utils/imageUpload.js');
  const png=await sharp({create:{width:200,height:200,channels:3,background:'white'}}).png().toBuffer();
  const meta=await sharp(await validatedImage(png,'image/png','profile')).metadata();
  assert.equal(meta.format,'webp');
  assert.equal(meta.width,150);
  await assert.rejects(validatedImage(png,'image/jpeg'));
  await assert.rejects(validatedImage(Buffer.from('not an image'),'image/png'));
});
