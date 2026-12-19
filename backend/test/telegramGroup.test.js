import test from 'node:test';
import assert from 'node:assert/strict';
import Store from '../src/models/Store.js';
import { groupStatus, manageGroup } from '../src/controllers/telegramGroupController.js';

process.env.TELEGRAM_BOT_TOKEN = '';
function request(action, body = {}) {
  return { params: { id: 'shop', action }, user: { _id: 'owner' }, body };
}
const response = {
  set() { return this; },
  json(value) { this.value = value; },
  sendStatus(status) { this.status = status; },
};

test('approval uses the pending destination and guards the write against stale requests', async t => {
  const pending = { requestId: 'pending', name: 'Team', groupId: '-42' };
  t.mock.method(Store, 'findOne', () => ({ select: () => ({ telegramPending: pending }) }));
  const write = t.mock.method(Store, 'findOneAndUpdate', (filter, update) => {
    assert.equal(filter.ownerId, 'owner');
    assert.equal(filter._id, 'shop');
    assert.equal(filter['telegramPending.requestId'], pending.requestId);
    assert.ok(filter['telegramPending.expiresAt'].$gt instanceof Date);
    assert.deepEqual(update.$set, { telegramGroupName: 'Team', telegramGroupId: '-42' });
    assert.equal(update.$unset.telegramPending, 1);
    return update.$set;
  });
  const res = { ...response };
  await manageGroup(request('approve', { requestId: 'pending', groupId: '-99' }), res);
  assert.equal(write.mock.callCount(), 1);
  assert.equal(res.value.sent, false);
});

test('reject leaves current alerts active, disconnect clears active and pending groups', async t => {
  const write = t.mock.method(Store, 'findOneAndUpdate', () => ({}));
  await manageGroup(request('reject', { requestId: 'pending' }), response);
  const rejection = write.mock.calls[0].arguments[1];
  assert.equal(rejection.$set, undefined);
  assert.equal(rejection.$unset.telegramGroupId, undefined);
  assert.equal(rejection.$unset.telegramPending, 1);
  await manageGroup(request('disconnect', { groupId: '-12' }), response);
  const [filter, update] = write.mock.calls[1].arguments;
  assert.deepEqual(filter, { _id: 'shop', ownerId: 'owner', telegramGroupId: '-12' });
  for (const field of ['telegramGroupId','telegramGroupName','telegramPending','telegramLinkCode']) {
    assert.equal(update.$unset[field], 1);
  }
});

test('expired requests and unused codes are hidden, missing or stale destinations are refused', async t => {
  t.mock.method(Store, 'findOne', filter => filter.telegramGroupId ? null : ({
    select: () => ({
      telegramPending: { expiresAt: new Date(0) }, telegramLinkCode: 'private',
      telegramGroupId: '-11', telegramGroupName: 'Existing',
    }),
  }));
  const res = { ...response };
  await groupStatus(request(), res);
  assert.deepEqual(res.value, { current: { groupId: '-11', name: 'Existing' }, pending: null, waitingUntil: null });
  await manageGroup(request('test', { groupId: '-99' }), res);
  assert.equal(res.status, 409);
  await manageGroup(request('approve'), res);
  assert.equal(res.status, 400);
});
