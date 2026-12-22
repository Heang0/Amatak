import sharp from 'sharp';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

function providerHost(value, provider) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    const domains = provider === 'google' ? ['googleusercontent.com'] : ['t.me', 'telegram.org', 'telesco.pe'];
    return domains.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain));
  } catch {
    return false;
  }
}

// Only accept photo fields from a verified provider identity.
export function socialPhoto(current, supplied, provider) {
  if (current && !providerHost(current, provider)) return current;
  return providerHost(supplied, provider) ? supplied : current || '';
}

// A Telegram file URL contains the bot credential. Only save the resized pixels.
export async function telegramThumbnail(id, token) {
  if (!token || !/^\d+$/.test(String(id))) return '';
  const signal = AbortSignal.timeout(4000);
  const call = async (method, body) => {
    const response = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), redirect: 'error', signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.ok ? data.result : null;
  };
  try {
    const photos = await call('getUserProfilePhotos', { user_id: Number(id), limit: 1 });
    const fileId = photos?.photos?.[0]?.[0]?.file_id;
    if (!fileId) return '';
    const file = await call('getFile', { file_id: fileId });
    const path = file?.file_path;
    if (!path || !/^[\w/-]+\.(jpe?g|png|webp)$/i.test(path) || file.file_size > 1048576) return '';
    const response = await fetch('https://api.telegram.org/file/bot' + token + '/' + path,
      { redirect: 'error', signal });
    if (!response.ok) return '';
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 1048576) return '';
      chunks.push(chunk);
    }
    const image = await sharp(Buffer.concat(chunks), { limitInputPixels: 4000000 })
      .rotate().resize(128, 128).webp({ quality: 78 }).toBuffer();
    return 'data:image/webp;base64,' + image.toString('base64');
  } catch {
    // A private photo or a provider timeout must never prevent sign-in.
    return '';
  }
}

export async function syncTelegramPhoto(user, supplied, token) {
  try {
    const previous = user.profilePic || '';
    const photo = socialPhoto(previous, supplied, 'telegram') ||
      await telegramThumbnail(user.telegramId, token);
    if (!photo || photo === previous) return;
    // Keep a manual upload made while the provider was responding.
    const saved = await db.update(users).set({ profilePic: photo })
      .where(and(eq(users.id, user._id), eq(users.profilePic, previous)))
      .returning({ id: users.id });
    if (saved.length) user.profilePic = photo;
  } catch {
    // Photo storage is optional and independent of session creation.
  }
}
