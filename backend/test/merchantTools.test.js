import assert from 'node:assert/strict';
import test from 'node:test';
import { reportPeriod, customPeriod } from '../src/controllers/salesReportController.js';
import { translationHandler, splitTranslation } from '../src/controllers/translateController.js';

test('report periods include Cambodia midnight, year boundaries and leap day', () => {
  const period = reportPeriod(7, Date.parse('2026-12-31T17:00:00Z'));
  assert.equal(period.dates.length, 7);
  assert.equal(period.dates.at(-1), '2027-01-01');
  assert.equal(period.start.toISOString(), '2026-12-25T17:00:00.000Z');
  assert.equal(period.previous.toISOString(), '2026-12-18T17:00:00.000Z');
  assert.ok(reportPeriod(30, Date.parse('2024-03-01T00:00Z')).dates.includes('2024-02-29'));
});

const cache = {get:async()=>undefined,put:async()=>{}};
const translate = translationHandler(cache);
const request = (text,user='a')=>({user:{_id:user},body:{text,from:'en',to:'km'}});

test('free translation preserves long Khmer descriptions within fallback limits',()=>{
  const text='សៀវភៅ'.repeat(300)+' 👕 blue shirt';
  const parts=splitTranslation(text);
  assert.ok(parts.every(p=>Buffer.byteLength(p)<=480));
  assert.equal(parts.join(''),text);
});

test('free translation works without credentials and isolates cached results',async t=>{
  const calls=t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(new URL(url).hostname,'translate.googleapis.com');
    assert.equal(new URL(url).searchParams.has('key'),false);
    return Response.json([[['អាវខៀវ']]]);
  });
  const run=user=>translate(request('blue shirt',user),{json:data=>assert.equal(data.translatedText,'អាវខៀវ')});
  await Promise.all([run('a'),run('a')]);
  await run('a');
  assert.equal(calls.mock.callCount(),1);
  await run('b');
  assert.equal(calls.mock.callCount(),2);
});

test('free fallback handles Google throttling and reports exhausted quota',async t=>{
  const calls=t.mock.method(globalThis,'fetch',async url=>{
    if(url.includes('googleapis')) return new Response('',{status:429});
    return new URL(url).searchParams.get('q')==='book'
      ? Response.json({responseStatus:200,responseData:{translatedText:'សៀវភៅ'}})
      : Response.json({responseStatus:429,quotaFinished:true});
  });
  await translate(request('book'),{json:data=>assert.equal(data.translatedText,'សៀវភៅ')});
  let code;
  await translate(request('second'),{status(n){code=n;return this},json(){}});
  assert.equal(code,429);
  assert.equal(calls.mock.callCount(),3);
});

test('custom dates include both endpoints in Cambodia and reject invalid ranges',()=>{
  const now = Date.parse('2026-06-30T08:00:00Z');
  const range = customPeriod('2024-02-29','2024-03-01',now);
  assert.deepEqual(range.dates,['2024-02-29','2024-03-01']);
  assert.equal(range.start.toISOString(),'2024-02-28T17:00:00.000Z');
  assert.equal(range.end.toISOString(),'2024-03-01T16:59:59.999Z');
  assert.equal(range.previous.toISOString(),'2024-02-26T17:00:00.000Z');
  for(const from of ['2026-02-30','2026-07-01','2024-01-01','bad'])
    assert.equal(customPeriod(from,'2026-06-30',now),null);
});
