import sharp from 'sharp';

export async function validatedImage(bytes, mime, type) {
  const image = sharp(bytes,{limitInputPixels:25000000,failOn:'warning'});
  const {format,pages} = await image.metadata();
  if (!['jpeg','webp','png'].includes(format) || mime !== 'image/'+format || pages > 1) {
    throw Error('Unsupported image');
  }
  const size = type === 'banner' ? 800 : ['profile','storeLogo'].includes(type) ? 150 : 600;
  const resizeOptions = size === 600
    ? { fit: 'cover', position: 'centre' }
    : { fit: 'inside', withoutEnlargement: true };
  return image.rotate().resize(size,size,resizeOptions).webp({quality:85}).toBuffer();
}
