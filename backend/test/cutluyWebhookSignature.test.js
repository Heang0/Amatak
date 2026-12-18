import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { isValidCutLuyWebhookSignature } from '../src/utils/cutluyWebhookSignature.js';

const secret = 'test-webhook-secret';
const timestamp = 1_800_000_000;
const rawBody = Buffer.from('{"type":"payment.completed"}');

const createSignature = (body, signedAt = timestamp) => {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${signedAt}.${body.toString('utf8')}`)
    .digest('hex');
  return `t=${signedAt},v1=${digest}`;
};

test('accepts a valid fresh CutLuy signature', () => {
  assert.equal(
    isValidCutLuyWebhookSignature(createSignature(rawBody), rawBody, secret, timestamp * 1000),
    true,
  );
});

test('rejects a signature when the raw body changes', () => {
  assert.equal(
    isValidCutLuyWebhookSignature(createSignature(rawBody), Buffer.from('{"type":"payment.failed"}'), secret, timestamp * 1000),
    false,
  );
});

test('rejects stale timestamps and malformed signatures', () => {
  assert.equal(
    isValidCutLuyWebhookSignature(createSignature(rawBody, timestamp - 301), rawBody, secret, timestamp * 1000),
    false,
  );
  assert.equal(
    isValidCutLuyWebhookSignature('t=bad,v1=not-a-signature', rawBody, secret, timestamp * 1000),
    false,
  );
});
