import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { consumeTelegramSignature } from '../src/services/telegramMiniAppReplay.js';

test('Telegram authentication signature is consumed only once', async () => {
  const consumed = new Set();

  const query = async (parts, ...values) => {
    const statement = parts.join('?');

    if (statement.includes('DELETE FROM')) {
      return [];
    }

    const hash = values[0];

    if (consumed.has(hash)) return [];

    consumed.add(hash);

    return [{ signature_hash: hash }];
  };

  const params = new URLSearchParams({
    signature: crypto.randomBytes(64).toString('base64url'),
    auth_date: String(Math.floor(Date.now() / 1000))
  });

  const data = params.toString();

  assert.equal(
    await consumeTelegramSignature(data, '123456789', query),
    true
  );

  assert.equal(
    await consumeTelegramSignature(data, '123456789', query),
    false
  );

  params.set('auth_date', '100');

  assert.equal(
    await consumeTelegramSignature(
      params.toString(),
      '123456789',
      query
    ),
    false
  );
});
