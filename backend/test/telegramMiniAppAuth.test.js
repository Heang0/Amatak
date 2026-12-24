import test from 'node:test';
import assert from 'node:assert/strict';
import Store from '../src/models/Store.js';
import { telegramMiniAppLogin } from '../src/controllers/telegramMiniAppAuthController.js';

function response() {
  return {
    code: 200,
    set() { return this; },
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    }
  };
}

test('Mini App login is disabled by default', async () => {
  process.env.TELEGRAM_MINI_APP_LOGIN = 'false';

  const res = response();

  await telegramMiniAppLogin({ body: {} }, res);

  assert.equal(res.code, 503);
  assert.equal(res.data.code, 'MINI_APP_LOGIN_DISABLED');
});

test('Mini App login rejects missing authentication data', async () => {
  process.env.TELEGRAM_MINI_APP_LOGIN = 'true';

  const res = response();

  await telegramMiniAppLogin({ body: {} }, res);

  assert.equal(res.code, 400);
});

test('Mini App login rejects mismatched store scope', async () => {
  const res = response();

  await telegramMiniAppLogin({
    body: {
      storeId: '0123456789abcdef01234567',
      initData: 'dGVzdA'
    },
    get: () => 'abcdef0123456789abcdef01'
  }, res);

  assert.equal(res.code, 400);
});

test('Mini App login rejects unknown stores', async t => {
  t.mock.method(Store, 'findById', async () => null);

  const res = response();

  await telegramMiniAppLogin({
    body: {
      storeId: '0123456789abcdef01234567',
      initData: 'dGVzdA'
    },
    get: () => undefined
  }, res);

  assert.equal(res.code, 404);
});

test('Mini App login rejects stores without connected bots', async t => {
  t.mock.method(Store, 'findById', async () => ({
    isActive: true,
    paymentSettings: {}
  }));

  const res = response();

  await telegramMiniAppLogin({
    body: {
      storeId: '0123456789abcdef01234567',
      initData: 'dGVzdA'
    },
    get: () => undefined
  }, res);

  assert.equal(res.code, 404);
});
