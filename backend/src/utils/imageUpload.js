import sharp from 'sharp';

export async function validatedImage(bytes, mime, type) {
  const image = sharp(bytes, {
    limitInputPixels: 25000000,
    failOn: 'warning'
  });

  const { format, pages } = await image.metadata();

  if (
    !['jpeg', 'webp', 'png'].includes(format) ||
    mime !== 'image/' + format ||
    pages > 1
  ) {
    throw Error('Unsupported image');
  }

  const isBanner = type === 'banner';
  const isSmallImage = ['profile', 'storeLogo'].includes(type);

  const width = isBanner ? 800 : isSmallImage ? 150 : 800;
  const height = isBanner ? 800 : isSmallImage ? 150 : 800;

  return image
    .rotate()
    .resize(width, height, {
      fit: 'inside',
      withoutEnlargement: true
    })
    .webp({ quality: 85 })
    .toBuffer();
}
