import test from 'node:test';
import assert from 'node:assert/strict';
import Store from '../src/models/Store.js';
import { sealKey } from '../src/utils/merchantKeys.js';
import { syncStoreBotMenu } from '../src/controllers/storeBotController.js';

const storeId = '29d2f045814b0ada4cec3971';
const ownerId = '111111111111111111111111';
const otherId = '222222222222222222222222';
const fakeToken = '123456789:fake_test_token';

function response() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('Telegram menu synchronization security', async (t) => {
  const previousKey = process.env.MERCHANT_KEY_BASE64;
  process.env.MERCHANT_KEY_BASE64 =
    Buffer.alloc(32, 7).toString('base64');

  t.after(() => {
    if (previousKey === undefined) {
      delete process.env.MERCHANT_KEY_BASE64;
    } else {
      process.env.MERCHANT_KEY_BASE64 = previousKey;
    }
  });

  const store = {
    _id: storeId,
    ownerId,
    slug: 'test-shop',
    paymentSettings: {
      telegramBot: {
        token: sealKey(fakeToken, storeId),
        username: 'test_shop_bot',
      },
    },
  };

  let currentStore = store;
  let telegramCalls = [];
  let telegramSuccess = true;

  t.mock.method(Store, 'findById', async () => currentStore);

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    telegramCalls.push({
      url,
      body: JSON.parse(options.body),
    });

    return {
      ok: telegramSuccess,
      json: async () => ({
        ok: telegramSuccess,
        result: telegramSuccess,
      }),
    };
  });

  async function invoke(user) {
    telegramCalls = [];
    const res = response();

    await syncStoreBotMenu({
      params: { id: storeId },
      user,
    }, res);

    return res;
  }

  await t.test('rejects another store owner', async () => {
    const res = await invoke({
      _id: otherId,
      role: 'store_admin',
    });

    assert.equal(res.statusCode, 403);
    assert.equal(telegramCalls.length, 0);
  });

  await t.test('rejects missing user', async () => {
    const res = await invoke(undefined);

    assert.equal(res.statusCode, 403);
    assert.equal(telegramCalls.length, 0);
  });

  await t.test('rejects missing store', async () => {
    currentStore = null;

    try {
      const res = await invoke({
        _id: ownerId,
        role: 'store_admin',
      });

      assert.equal(res.statusCode, 404);
      assert.equal(telegramCalls.length, 0);
    } finally {
      currentStore = store;
    }
  });

  await t.test('rejects disconnected bot', async () => {
    currentStore = {
      ...store,
      paymentSettings: {},
    };

    try {
      const res = await invoke({
        _id: ownerId,
        role: 'store_admin',
      });

      assert.equal(res.statusCode, 400);
      assert.equal(telegramCalls.length, 0);
    } finally {
      currentStore = store;
    }
  });

  await t.test('owner updates canonical menu URL', async () => {
    const res = await invoke({
      _id: ownerId,
      role: 'store_admin',
    });

    assert.equal(res.statusCode, 200);
    assert.equal(telegramCalls.length, 1);

    assert.equal(
      telegramCalls[0].url,
      `https://api.telegram.org/bot${fakeToken}/setChatMenuButton`
    );

    assert.deepEqual(telegramCalls[0].body, {
      menu_button: {
        type: 'web_app',
        text: 'Open Store',
        web_app: {
          url: 'https://amatak-kh.site/test-shop',
        },
      },
    });

    assert.equal(
      res.body.miniAppUrl,
      'https://amatak-kh.site/test-shop'
    );

    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.equal(JSON.stringify(res.body).includes(fakeToken), false);
    assert.equal(JSON.stringify(res.body).includes(store.paymentSettings.telegramBot.token), false);
  });

  await t.test('allows authorized superadmin', async () => {
    const res = await invoke({
      _id: otherId,
      role: 'superadmin',
    });

    assert.equal(res.statusCode, 200);
    assert.equal(telegramCalls.length, 1);
  });

  await t.test('handles Telegram rejection', async () => {
    telegramSuccess = false;

    try {
      const res = await invoke({
        _id: ownerId,
        role: 'store_admin',
      });

      assert.equal(res.statusCode, 502);
      assert.equal(telegramCalls.length, 1);
      assert.equal(JSON.stringify(res.body).includes(fakeToken), false);
    } finally {
      telegramSuccess = true;
    }
  });
});