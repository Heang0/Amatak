import 'dotenv/config';
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function audit() {
  let cursor;
  let count = 0;
  let bytes = 0;
  let pages = 0;
  const assets = [];

  do {
    const result = await cloudinary.api.resources({
      resource_type: 'image',
      type: 'upload',
      prefix: 'amatak/',
      max_results: 500,
      ...(cursor ? { next_cursor: cursor } : {}),
    });

    pages++;

    for (const asset of result.resources) {
      count++;
      bytes += asset.bytes || 0;

      assets.push({
        id: asset.public_id,
        kb: Number(((asset.bytes || 0) / 1024).toFixed(2)),
        format: asset.format,
        created: asset.created_at,
      });
    }

    cursor = result.next_cursor;
  } while (cursor);

  console.log('\n=== CLOUDINARY STORAGE AUDIT ===');
  console.log('Total images:', count);
  console.log('Total original bytes:', bytes);
  console.log('Total original MB:', (bytes / 1024 / 1024).toFixed(2));
  console.log('API requests:', pages);

  console.log('\n=== IMAGE FORMATS ===');

  const formats = {};

  for (const asset of assets) {
    const format = asset.format || 'unknown';
    formats[format] = (formats[format] || 0) + 1;
  }

  console.table(formats);

  console.log('\n=== 10 LARGEST IMAGES ===');

  console.table(
    assets.sort((a, b) => b.kb - a.kb).slice(0, 10)
  );

  console.log('\nREAD-ONLY AUDIT COMPLETE');
  console.log('No images were deleted.');
}

audit().catch((error) => {
  console.error(
    'Audit failed. Status:',
    error?.http_code || 'unknown'
  );
  process.exitCode = 1;
});