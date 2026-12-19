import test from 'node:test';
import assert from 'node:assert/strict';
import { productPhotos } from '../src/controllers/productController.js';

test('gallery photos replace the old default or missing cover without duplicates', () => {
  const legacy = 'https://images.unsplash.com/photo-1559525839-b184a4d698c7?w=500&q=80';
  for (const cover of [legacy, '', undefined, '/product-placeholder.svg']) {
    assert.deepEqual(productPhotos(cover, ['a.jpg', 'b.jpg']), { imageUrl: 'a.jpg', images: ['b.jpg'] });
    assert.deepEqual(productPhotos(cover), { imageUrl: '', images: [] });
  }
});

test('explicit main image wins and gallery order is preserved', () => {
  assert.deepEqual(productPhotos('cover.jpg', ['b.jpg', 'cover.jpg', 'a.jpg']),
    { imageUrl: 'cover.jpg', images: ['b.jpg', 'a.jpg'] });
});
