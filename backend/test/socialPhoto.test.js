import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { db } from '../src/db/index.ts';
import { socialPhoto, syncTelegramPhoto } from '../src/services/socialPhoto.js';

test('signed profile URLs update provider photos and preserve personal uploads', () => {
  for (const [provider, domain] of [['google','lh3.googleusercontent.com'], ['telegram','cdn4.telesco.pe']]) {
    const url = 'https://' + domain + '/avatar.jpg';
    assert.equal(socialPhoto('', url, provider), url);
    assert.equal(socialPhoto(url, url + '?new', provider), url + '?new');
    assert.equal(socialPhoto(url, undefined, provider), url);
    const custom = 'https://images.example.org/' + domain;
    assert.equal(socialPhoto(custom, url, provider), custom);
    assert.equal(socialPhoto('', 'https://' + domain + '.example.org/image', provider), '');
  }
});

test('bot sign-in stores a thumbnail without exposing credentials and skips existing photos', async t => {
  const image = await sharp({create:{width:160,height:160,channels:3,background:'blue'}}).jpeg().toBuffer();
  const replies = [
    Response.json({ok:true,result:{photos:[[{file_id:'sample'}]]}}),
    Response.json({ok:true,result:{file_path:'photos/photo.jpg'}}),
    new Response(image),
  ];
  const network = t.mock.method(globalThis, 'fetch', async () => replies.shift());
  let stored;
  t.mock.method(db, 'update', () => ({ set(values) {
    stored = values.profilePic;
    return {where: () => ({returning: async () => [{id:'1'}]})};
  }}));
  const user = {_id:'1', telegramId:'123', profilePic:''};
  await syncTelegramPhoto(user, undefined, 'test-token');
  assert.match(stored, /^data:image\/webp;base64,/);
  assert.equal(stored.includes('test-token'), false);
  assert.equal(user.profilePic, stored);
  const info = await sharp(Buffer.from(stored.split(',')[1], 'base64')).metadata();
  assert.equal(info.width, 128);
  await syncTelegramPhoto(user, undefined, 'test-token');
  assert.equal(network.mock.callCount(), 3);
});

test('private photos and provider outages leave sign-in available', async t => {
  const user = {_id:'1', telegramId:'123', profilePic:''};
  t.mock.method(globalThis, 'fetch', async () => Response.json({ok:true,result:{photos:[]}}));
  await syncTelegramPhoto(user, undefined, 'test-token');
  globalThis.fetch.mock.mockImplementation(async () => { throw new Error('offline'); });
  await syncTelegramPhoto(user, undefined, 'test-token');
  assert.equal(user.profilePic, '');
});
