import test from 'node:test';
import assert from 'node:assert/strict';
import { OAuth2Client } from 'google-auth-library';
import User from '../src/models/User.js';
import TelegramSession from '../src/models/TelegramSession.js';
import { googleLogin, checkTelegramSession } from '../src/controllers/authController.js';

process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.JWT_SECRET = 'test-only';
process.env.TELEGRAM_BOT_TOKEN = '';

function response() {
  return {
    code: 200,
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
}

test('Google creates separate profiles and returns the right one on repeat login', async t => {
  const users = [];
  t.mock.method(OAuth2Client.prototype, 'getTokenInfo', async () => ({ aud: 'test-client' }));
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    email: 'person@example.org', sub: '123', email_verified: true, picture: 'https://lh3.googleusercontent.com/avatar',
  }));
  t.mock.method(User, 'findOne', async filter => users.find(u => u.role === filter.role && u.googleId === filter.$or[0].googleId));
  t.mock.method(User, 'create', async fields => {
    const user = new User(fields);
    await user.validate();
    users.push(user);
    return user;
  });
  for (const role of ['customer', 'store_admin', 'customer', 'store_admin', 'superadmin']) {
    const res = response();
    await googleLogin({ body: { role, accessToken: 'mock' } }, res);
    if (role === 'superadmin') assert.equal(res.code, 400);
    else {
      assert.equal(res.data.role, role);
      assert.equal(res.data.profilePic, 'https://lh3.googleusercontent.com/avatar');
      assert.ok(res.data.token);
    }
  }
  assert.equal(users.length, 2);
});

test('Telegram resolves new customers without email and refuses admin sessions', async t => {
  const { processTelegramUpdate } = await import('../src/services/telegramBot.js');
  const session = { status: 'pending' };
  let user;
  t.mock.method(TelegramSession, 'findOne', async () => session);
  t.mock.method(TelegramSession, 'findOneAndUpdate', async (_, values) => Object.assign(session, values));
  t.mock.method(User, 'findOneAndUpdate', async (_, update) => {
    user = new User(update.$setOnInsert);
    await user.validate();
    return { value: user, lastErrorObject: { upserted: user._id } };
  });
  t.mock.method(User, 'findById', () => ({ select: async () => user }));
  await processTelegramUpdate({ message: { chat: { id: 42 }, from: { id: 42 }, text: '/start login_test' } });
  const req = { params: { sessionId: 'test' } };
  const res = response();
  await checkTelegramSession(req, res);
  assert.equal(res.data.user.role, 'customer');
  assert.ok(res.data.user.token);
  assert.equal(user.email, undefined);
  user.role = 'store_admin';
  await checkTelegramSession(req, res);
  assert.equal(res.code, 403);
});

test('Google ID login checks audience and never calls userinfo', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('unexpected network request'); });
  const verify = t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
    assert.equal(audience, 'test-client');
    if (idToken !== 'valid') throw new Error('invalid');
    return { getPayload: () => ({ sub: '123', email: 'person@example.org', email_verified: true }) };
  });
  const lookup = t.mock.method(User, 'findOne', async ({ role }) => new User({ role, googleId: '123', name: 'Tester' }));
  for (const credential of ['valid', 'invalid']) {
    const res = response();
    await googleLogin({ body: { role: 'customer', credential } }, res);
    assert.equal(res.code, credential === 'valid' ? 200 : 401);
  }
  assert.equal(verify.mock.callCount(), 2);
  assert.equal(lookup.mock.callCount(), 1);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('Telegram confirmations distinguish registration and returning login and escape names', async () => {
  const { telegramLoginMessage } = await import('../src/services/telegramBot.js');
  for (const isNew of [true, false]) {
    const lines = telegramLoginMessage('Hak & <Chhaiheang>', isNew).split('\n\n');
    assert.deepEqual(lines, [
      isNew ? '\u2705 <b>Account created!</b>' : '\u2705 <b>Logged in!</b>',
      (isNew ? 'Welcome' : 'Welcome back') + ', <b>Hak &amp; &lt;Chhaiheang&gt;</b>!',
      "Return to the website \u2014 you're now signed in.",
    ]);
  }
});

test('Telegram ignores confirmed and consumed links and warns only for expired pending links', async t => {
  const { processTelegramUpdate } = await import('../src/services/telegramBot.js');
  const sendMessage = t.mock.fn(async () => {});
  const update = { message: { chat: { id: 42 }, from: { id: 42 }, text: '/start login_test' } };
  let session;
  t.mock.method(TelegramSession, 'findOne', async () => session);
  for (session of [{ status: 'authenticated' }, null]) {
    await processTelegramUpdate(update, { sendMessage });
  }
  assert.equal(sendMessage.mock.callCount(), 0);
  session = { status: 'pending', expiresAt: new Date(0) };
  await processTelegramUpdate(update, { sendMessage });
  assert.equal(sendMessage.mock.callCount(), 1);
  assert.match(sendMessage.mock.calls[0].arguments[1], /Link expired/);
});

test('plain Start identifies the linked store privately without creating customers', async t => {
  const { processTelegramUpdate } = await import('../src/services/telegramBot.js');
  const { default: Store } = await import('../src/models/Store.js');
  let user = { _id: 'owner', role: 'store_admin', name: 'Hak' };
  t.mock.method(User, 'findOne', async () => user);
  const create = t.mock.method(User, 'findOneAndUpdate', async () => {});
  t.mock.method(Store, 'find', async filter => {
    assert.deepEqual(filter, { ownerId: 'owner' });
    return [{ name: 'jebJob' }];
  });
  const sendMessage = t.mock.fn(async () => {});
  const message = { chat: { id: 42, type: 'private' }, from: { id: 42 }, text: '/start' };
  await processTelegramUpdate({ message }, { sendMessage });
  assert.deepEqual(sendMessage.mock.calls[0].arguments, [42, 'Your Telegram is now connected to <b>jebJob</b>.', { parse_mode: 'HTML' }]);
  user = null;
  await processTelegramUpdate({ message }, { sendMessage });
  assert.match(sendMessage.mock.calls[1].arguments[1], /To link your store admin account/);
  assert.equal(create.mock.callCount(), 0);
  message.chat.type = 'group';
  await processTelegramUpdate({ message }, { sendMessage });
  assert.equal(sendMessage.mock.callCount(), 2);
});
