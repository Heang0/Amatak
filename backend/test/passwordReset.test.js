import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { recoveryHandlers } from '../src/controllers/passwordReset.js';
import { authenticate, issueSession } from '../src/utils/generateToken.js';

test('merchant recovery hides membership, expires, revokes sessions and prevents reuse', async t => {
  process.env.JWT_SECRET = 'test-only-secret';
  process.env.RESEND_API_KEY = 'test-only';
  process.env.RESET_EMAIL_FROM = 'test@example.org';
  const user = { id: 'store-test', email: 'owner@example.org', password: 'old-hash' };
  const db = async (_, value) => [user.email, user.id].includes(value) ? [{ ...user }] : [];
  db.begin = fn => fn(async (_, hash, id, email, old) => {
    if (id !== user.id || email !== user.email || old !== user.password) return [];
    user.password = hash;
    return [{ id }];
  });
  const inbox = [];
  const { forgotPassword, resetPassword } = recoveryHandlers(db, async (_, req) => {
    inbox.push(JSON.parse(req.body));
    return { ok: true };
  });
  const res = { sendStatus: status => status };
  for (const email of [user.email, 'unknown@example.org']) {
    let status;
    forgotPassword({ body: { email, locale: 'en' } }, { sendStatus: code => { status = code; } });
    assert.equal(status, 202);
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(inbox.length, 1);
  const url = new URL(inbox[0].text.split('\n')[2]);
  assert.equal(url.pathname, '/en/login/reset');
  const token = url.hash.slice(1);
  const password = 'a new test password';
  const reset = (value, pass = password) => resetPassword({ body: { token: value, password: pass } }, res);
  assert.equal(await reset(token, 'short'), 400);
  assert.equal(await reset(token + 'x'), 400);
  const now = Date.now();
  const clock = t.mock.method(Date, 'now', () => now + 16 * 60000);
  assert.equal(await reset(token), 400);
  clock.mock.restore();
  const session = await issueSession({}, {}, { _id: user.id, role: 'store_admin' });
  assert.deepEqual((await Promise.all([reset(token), reset(token)])).sort(), [204, 400]);
  assert.equal(await authenticate(session), null);
  assert.ok(await bcrypt.compare(password, user.password));
  assert.equal(await reset(token), 400);
});
