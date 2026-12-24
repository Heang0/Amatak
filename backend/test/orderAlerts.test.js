import test from 'node:test';
import assert from 'node:assert/strict';
import Order from '../src/models/Order.js';
import Store from '../src/models/Store.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import { savePresets, pairTelegram } from '../src/controllers/storeController.js';
import { confirmPaidOrder, sendNewOrderAlert, sendOrderAlerts } from '../src/services/orderNotifications.js';

test('concurrent verified callbacks trigger one alert and stock deduction', async t => {
  const order = { _id: 'a', orderStatus: 'PENDING', paymentStatus: 'PENDING' };
  t.mock.method(Order, 'findOneAndUpdate', async (filter, update) => {
    assert.equal(filter.paymentStatus.$ne, 'PAID');
    if (order.paymentStatus === 'PAID') return null;
    return Object.assign(order, update.$set);
  });
  const stock = t.mock.fn();
  const notify = t.mock.fn();
  await Promise.all([1,2].map(() => confirmPaidOrder(order, stock, notify)));
  assert.equal(order.orderStatus, 'PROCESSING');
  assert.equal(stock.mock.callCount(), 1);
  assert.equal(notify.mock.callCount(), 1);
});

test('paid alerts and shipping updates go to customer and group, guest details stay in group', async t => {
  t.mock.method(Store, 'findById', () => ({ select: () => ({ name: 'Shop', telegramGroupId: 'group' }) }));
  t.mock.method(User, 'findOne', () => ({ select: () => ({ telegramId: 'customer' }) }));
  const messages = new Map();
  const send = (id, message) => messages.set(id, message);
  const order = { _id: 'abc', customerId: 'me', paymentStatus: 'PENDING', guestInfo: { phone: 'secret' },
    items: [], populate() {}, totalAmount: 10, paymentCurrency: 'USD' };
  await sendOrderAlerts(order, true, send);
  assert.equal(messages.size, 0);
  order.paymentStatus = 'PAID';
  await sendOrderAlerts(order, true, send);
  assert.match(messages.get('group'), /secret/);
  assert.match(messages.get('customer'), /Payment confirmed/);
  assert.doesNotMatch(messages.get('customer'), /secret/);
  order.orderStatus = 'SHIPPED';
  await sendOrderAlerts(order, false, send);
  assert.match(messages.get('customer'), /Shipped/);
  assert.match(messages.get('group'), /Shipped/);
  messages.clear();
  await sendOrderAlerts({ ...order, isGuest: true }, true, send);
  assert.deepEqual([...messages.keys()], ['group']);
});

test('unpaid free-plan orders send item and customer details to the store Telegram group', async t => {
  t.mock.method(Store, 'findById', () => ({ select: () => ({ name: 'Shop', telegramGroupId: 'group' }) }));
  const order = {
    _id: 'abc123',
    storeId: 'shop',
    guestInfo: { name: 'Customer', phone: '12345', address: 'Street 1' },
    deliveryPartner: 'J&T Express',
    deliveryNote: 'Call on arrival',
    totalAmount: 25,
    items: [{ quantity: 2, price: 10, productId: { title: 'Tea' } }],
    populate: async () => {},
  };
  const messages = [];
  await sendNewOrderAlert(order, (chatId, message, options) => messages.push({ chatId, message, options }));
  assert.equal(messages.length, 1);
  assert.equal(messages[0].chatId, 'group');
  assert.equal(messages[0].options.parse_mode, 'HTML');
  assert.deepEqual(
    messages[0].options.reply_markup.inline_keyboard,
    [[{
      text: 'View Orders',
      url: 'https://amatak-kh.site/admin/orders'
    }]]
  );
  assert.match(messages[0].message, /J&amp;T Express/);
  assert.match(messages[0].message, /payment not collected/i);
  assert.match(messages[0].message, /Customer<\/b>\nCustomer/);
  assert.match(messages[0].message, /2 × Tea — 20\.00 USD/);
  assert.match(messages[0].message, /<b>25\.00 USD<\/b>/);
});

test('preset writes require store ownership and normalize saved choices', async t => {
  t.mock.method(Store, 'findOneAndUpdate', (filter, update) => {
    assert.deepEqual(filter, { _id: 'shop', ownerId: 'owner' });
    return { select: () => update.$set };
  });
  const presets = [{name:'Watch', variants:[{name:'Band Color', options:[' Black ', 'Black', 'Blue']}]}];
  await savePresets({params:{id:'shop'},user:{_id:'owner'},body:{presets}}, {
    json: saved => assert.deepEqual(saved[0].variants[0].options, ['Black','Blue'])
  });
});

test('existing SKU is immutable', () => {
  const product = Product.hydrate({ sku: 'OLD-12' });
  product.sku = 'changed';
  assert.equal(product.sku, 'OLD-12');
});

test('product creation ignores submitted SKU and skips existing store codes', async t => {
  const { createProduct } = await import('../src/controllers/productController.js');
  const storeId = '123456789012345678901234';
  t.mock.method(Store, 'findById', () => ({ populate: () => ({ ownerId: 'owner', plan: { planId: { price: 0, maxProducts: 10 } } }) }));
  let sequence = 0;
  t.mock.method(Store, 'findByIdAndUpdate', (id, update) => {
    assert.equal(id, storeId);
    assert.equal(update.$inc.skuSequence, 1);
    return { select: () => ({ skuSequence: ++sequence }) };
  });
  t.mock.method(Product, 'exists', ({sku}) => sku === 'SKU-00001');
  t.mock.method(Product, 'countDocuments', () => 1);
  t.mock.method(Product, 'findOne', () => null);
  t.mock.method(Product.prototype, 'save', function () { return this; });
  let result;
  await createProduct({ body: { storeId, title: 'Watch', sku: 'manual' }, user: { _id: 'owner' } },
    { status: () => ({ json: product => { result = product; } }) });
  assert.equal(result.sku, 'SKU-00002');
  assert.equal(result.isBestSeller, false);
  for (const isBestSeller of [true, false]) {
    await createProduct({ body: { storeId, title: 'Serum', isBestSeller }, user: { _id: 'owner' } },
      { status: () => ({ json: product => { result = product; } }) });
    assert.equal(result.isBestSeller, isBestSeller);
  }
});

test('only a group with a valid one-time code can claim alerts', async t => {
  process.env.TELEGRAM_BOT_TOKEN = '';
  const { processTelegramUpdate } = await import('../src/services/telegramBot.js');
  let code;
  const generate = t.mock.method(Store, 'findOneAndUpdate', (filter, update) => {
    assert.equal(filter.ownerId, 'owner');
    code = update.$set.telegramLinkCode;
    return {};
  });
  await pairTelegram({ params: { id: 'shop' }, user: { _id: 'owner' } }, {
    set: () => ({ json: body => assert.equal(body.code, code) })
  });
  assert.match(code, /^[A-Za-z0-9_-]{12}$/);
  generate.mock.restore();
  const claim = t.mock.method(Store, 'findOneAndUpdate', (query, update) => {
    assert.equal(query.telegramLinkCode, code);
    assert.ok(query.telegramLinkExpiresAt.$gt instanceof Date);
    assert.equal(update.$set.telegramPending.groupId, '-123');
    assert.ok(update.$set.telegramPending.requestId);
    assert.equal(update.$set.telegramGroupId, undefined);
    assert.equal(update.$unset.telegramLinkCode, 1);
    return { name: 'Demo' };
  });
  const message = (type, value) => processTelegramUpdate({message: {
    chat: { id: -123, type }, text: '/link@amatakshop_bot ' + value,
  }});
  await message('private', code);
  await message('group', 'a'.repeat(24));
  assert.equal(claim.mock.callCount(), 0);
  await message('supergroup', code);
  assert.equal(claim.mock.callCount(), 1);
  code = 'a'.repeat(32);
  await message('group', code);
  assert.equal(claim.mock.callCount(), 2);
});


test('Public order tracking exposes only safe fields', async t => {
  const { getOrderById } =
    await import('../src/controllers/orderController.js');

  const order = {
    _id: 'order123',
    orderStatus: 'PROCESSING',
    paymentStatus: 'PAID',
    paymentMethod: 'KHQR',
    paymentCurrency: 'USD',
    orderSource: 'ONLINE',
    totalAmount: 25,
    createdAt: new Date().toISOString(),
    customerId: 'private-customer',
    guestInfo: {
      name: 'Private Name',
      phone: '012345678',
      address: 'Private Address'
    },
    deliveryNote: 'Private Note',
    bakongMd5: 'private-payment-reference',
    qrString: 'private-qr',
    paymentUrl: 'private-payment-url',
    futurePrivateField: 'must-not-leak',
    storeId: {
      _id: 'store123',
      name: 'Shop',
      slug: 'shop',
      ownerId: 'private-owner'
    },
    items: [{
      quantity: 2,
      price: 12.5,
      privateField: 'hidden',
      productId: {
        title: 'Tea',
        imageUrl: '/tea.png',
        privateField: 'hidden'
      }
    }]
  };

  const query = {
    populate() { return this; },
    then(resolve) {
      return Promise.resolve({
        ...order,
        toObject: () => structuredClone(order)
      }).then(resolve);
    }
  };

  t.mock.method(Order, 'findById', () => query);

  let result;
  let cacheControl;

  await getOrderById({
    params: { id: order._id },
    headers: {}
  }, {
    set(name, value) {
      if (name === 'Cache-Control') cacheControl = value;
      return this;
    },
    status(code) {
      assert.fail('Unexpected HTTP status: ' + code);
    },
    json(data) {
      result = data;
      return this;
    }
  });

  assert.equal(cacheControl, 'private, no-store');
  assert.equal(result._id, order._id);
  assert.equal(result.totalAmount, 25);
  assert.equal(result.paymentStatus, 'PAID');
  assert.equal(result.storeId.slug, 'shop');
  assert.equal(result.items[0].quantity, 2);
  assert.equal(result.items[0].productId.title, 'Tea');

  for (const key of [
    'customerId', 'guestInfo', 'deliveryNote',
    'bakongMd5', 'qrString', 'paymentUrl',
    'futurePrivateField'
  ]) {
    assert.equal(Object.hasOwn(result, key), false, key);
  }

  assert.equal(result.storeId.ownerId, undefined);
  assert.equal(result.items[0].privateField, undefined);
  assert.equal(result.items[0].productId.privateField, undefined);
});


test('Store-scoped Telegram merchant contact', async t => {
  const { storeTelegramIdentity } =
    await import('../src/services/storeTelegramIdentity.js');

  const storeId = 'a'.repeat(24);
  const customerId = 'b'.repeat(24);

  t.mock.method(Store, 'findById', () => ({
    select: () => ({
      name: 'Shop',
      telegramGroupId: 'merchant-group'
    })
  }));

  t.mock.method(User, 'findOne', () => ({
    select: () => ({ telegramId: null })
  }));

  const lookup = t.mock.method(
    storeTelegramIdentity,
    'getContact',
    async (store, user) => {
      assert.equal(user, customerId);
      return store === storeId
        ? { telegramId: '123456789' }
        : null;
    }
  );

  const order = {
    _id: 'order123',
    storeId,
    customerId,
    isGuest: false,
    orderSource: 'ONLINE',
    paymentStatus: 'PAID',
    totalAmount: 25,
    paymentCurrency: 'USD',
    guestInfo: { name: 'Customer', phone: '012345678' },
    items: [],
    populate: async () => {}
  };

  const messages = [];

  const send = (id, message, options) => {
    messages.push({ id, message, options });
  };

  await sendOrderAlerts(order, true, send);

  assert.equal(messages.length, 1);
  assert.equal(messages[0].id, 'merchant-group');

  assert.equal(
    messages[0].options.reply_markup.inline_keyboard[0][0].url,
    'tg://user?id=123456789'
  );

  messages.length = 0;

  await sendNewOrderAlert(
    { ...order, paymentStatus: 'PENDING' },
    send
  );

  assert.equal(messages.length, 1);
  assert.equal(
    messages[0].options.reply_markup.inline_keyboard[0][0].url,
    'tg://user?id=123456789'
  );

  messages.length = 0;

  await sendOrderAlerts(
    { ...order, storeId: 'c'.repeat(24) },
    true,
    send
  );

  assert.equal(messages.length, 1);
  assert.equal(
    messages[0].options.reply_markup.inline_keyboard.length,
    1
  );

  const previousCalls = lookup.mock.callCount();

  messages.length = 0;

  await sendNewOrderAlert(
    { ...order, isGuest: true },
    send
  );

  assert.equal(lookup.mock.callCount(), previousCalls);
  assert.equal(messages[0].options.reply_markup.inline_keyboard.length, 1);
});
