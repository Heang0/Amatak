export type ImageMaxDimension = 150 | 600 | 800;

const cloudinaryUploadPath = '/image/upload/';
const cloudinaryTransformationSegment = /^(?:a|ar|b|bo|c|dpr|e|f|fl|g|h|if|l|o|p|q|r|t|u|w|x|y|z)_/;

export function getOptimizedImageUrl(
  imageUrl: string | null | undefined,
  maxDimension: ImageMaxDimension,
  mode: 'default' | 'portrait' = 'default'
): string {
  if (!imageUrl) return '';

  const uploadIndex = imageUrl.indexOf(cloudinaryUploadPath);
  if (uploadIndex === -1) return imageUrl;

  const prefix = imageUrl.slice(0, uploadIndex + cloudinaryUploadPath.length);
  const assetPath = imageUrl.slice(uploadIndex + cloudinaryUploadPath.length).split('/');

  while (assetPath.length > 1 && cloudinaryTransformationSegment.test(assetPath[0])) {
    assetPath.shift();
  }

  if (mode === 'portrait') {
    return `${prefix}w_600,h_800,c_limit,q_auto,f_auto/${assetPath.join('/')}`;
  }

  const crop = maxDimension === 600 ? 'c_fill,g_auto' : 'c_limit';
  return `${prefix}w_${maxDimension},h_${maxDimension},${crop},q_auto,f_auto/${assetPath.join('/')}`;
}
