import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import Product from '../src/models/Product.js';
import {
  getProductImage,
  getProductByIdOrSlug
} from '../src/controllers/productController.js';

const storeId = '29d2f045814b0ada4cec3971';
const id = 'fc6041f52a6e33126eb26533';
const otherStore = '000000000000000000000001';

const cover = 'data:image/png;base64,Y292ZXI=';
const first = 'data:image/png;base64,Zmlyc3Q=';
const second = 'data:image/png;base64,c2Vjb25k';
const external = 'https://example.com/photo.webp';

const version = value =>
  createHash('md5').update(value, 'utf8').digest('hex');

const product = {
  _id: id,
  storeId,
  imageUrl: cover,
  images: [first, external, second]
};

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    set(key, value) {
      if (typeof key === 'object') {
        Object.assign(this.headers, key);
      } else {
        this.headers[key] = value;
      }
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    sendStatus(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('gallery URLs preserve order and external images', async t => {
  t.mock.method(Product, 'findById', async () => ({
    toObject: () => ({ ...product, images: [...product.images] })
  }));

  const res = response();

  await getProductByIdOrSlug({
    params: { id },
    query: { imageMode: 'url' }
  }, res);

  const base = `/api/products/image/${storeId}/${id}`;

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.imageUrl, `${base}?v=${version(cover)}`);
  assert.deepEqual(res.body.images, [
    `${base}?g=2&photo=1&v=${version(first)}`,
    external,
    `${base}?g=2&photo=3&v=${version(second)}`
  ]);
});

test('gallery image bytes, versions and store isolation', async t => {
  t.mock.method(Product, 'findOne', async filter =>
    filter._id === id && filter.storeId === storeId
      ? product
      : null
  );

  async function request(query, requestedStore = storeId) {
    const res = response();

    await getProductImage({
      params: { id, storeId: requestedStore },
      query
    }, res);

    return res;
  }

  const valid = [
    [{}, 'cover'],
    [{ v: version(cover) }, 'cover'],
    [{ photo: '1', v: version(first) }, 'first'],
    [{ photo: '3', v: version(second) }, 'second']
  ];

  for (const [query, expected] of valid) {
    const res = await request(query);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.toString(), expected);
    assert.equal(res.headers['Content-Type'], 'image/png');
    assert.match(res.headers['Cache-Control'], /public/);
    assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');

    assert.equal(
      res.headers['X-Amatak-Gallery'],
      query.photo ? `${query.photo}:${query.v}` : undefined
    );
  }

  const invalid = [
    { photo: '1' },
    { photo: '1', v: version(second) },
    { photo: '0', v: version(first) },
    { photo: '-1', v: version(first) },
    { photo: '4', v: version(first) },
    { photo: '01', v: version(first) },
    { photo: '1.5', v: version(first) },
    { photo: ['1', '3'], v: version(first) },
    { photo: '1', v: [version(first), version(first)] },
    { photo: '2', v: version(external) },
    { v: '00000000000000000000000000000000' }
  ];

  for (const query of invalid) {
    const res = await request(query);

    assert.equal(res.statusCode, 404, JSON.stringify(query));
    assert.equal(res.headers['Cache-Control'], 'no-store');
  }

  const wrongStore = await request({
    photo: '1',
    v: version(first)
  }, otherStore);

  assert.equal(wrongStore.statusCode, 404);
  assert.equal(wrongStore.headers['Cache-Control'], 'no-store');
});