import assert from 'node:assert/strict';
import test from 'node:test';
import { reportPeriod } from '../src/controllers/salesReportController.js';
import { splitTranslation, translateText } from '../src/controllers/translateController.js';

test('report periods include Cambodia midnight, year boundaries and leap day', () => {
  const period = reportPeriod(7, Date.parse('2026-12-31T17:00:00Z'));
  assert.equal(period.dates.length, 7);
  assert.equal(period.dates.at(-1), '2027-01-01');
  assert.equal(period.start.toISOString(), '2026-12-25T17:00:00.000Z');
  assert.equal(period.previous.toISOString(), '2026-12-18T17:00:00.000Z');
  assert.ok(reportPeriod(30, Date.parse('2024-03-01T00:00Z')).dates.includes('2024-02-29'));
});

test('long Khmer descriptions split within provider limits without losing characters', () => {
  const input = 'អាវយឺត'.repeat(200) + ' Blue shirt 👕\n'.repeat(30);
  const parts = splitTranslation(input);
  assert.ok(parts.every(part => Buffer.byteLength(part) <= 480));
  assert.equal(parts.join(''), input);
});

test('rate-limited translations fall back, share concurrent work and reuse cached text', async t => {
  const calls = t.mock.method(globalThis, 'fetch', async url =>
    url.includes('googleapis') ? new Response('', { status: 429 }) :
    Response.json({ responseStatus: 200, responseData: { translatedText: 'អាវខៀវ' } }));
  const request = () => translateText({
    method: 'POST', user: { _id: 'a' }, body: { from: 'en', to: 'km', text: 'blue shirt' },
  }, { json: data => assert.equal(data.translatedText, 'អាវខៀវ') });
  await Promise.all([request(), request()]);
  await request();
  assert.equal(calls.mock.callCount(), 2);
});
