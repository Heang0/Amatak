import crypto from 'node:crypto';

export function verifyTelegramInitData(initData, botToken) {
  if (typeof initData !== 'string' || !botToken) return null;
  if (!initData || initData.length > 8192) return null;

  const params = new URLSearchParams(initData);
  const keys = [...params.keys()];

  if (new Set(keys).size !== keys.length) return null;

  const hash = params.get('hash');

  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
    return null;
  }

  params.delete('hash');
  params.sort();

  const dataCheckString = [...params.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const expectedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest();

  const receivedHash = Buffer.from(hash, 'hex');

  if (!crypto.timingSafeEqual(expectedHash, receivedHash)) {
    return null;
  }

  const authDate = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);

  if (
    !Number.isSafeInteger(authDate) ||
    authDate <= 0 ||
    authDate > now + 60 ||
    now - authDate > 3600
  ) {
    return null;
  }

  try {
    const user = JSON.parse(params.get('user') || 'null');

    if (!user || !Number.isSafeInteger(user.id)) {
      return null;
    }

    if (user.id <= 0 || user.is_bot) return null;

    return user;
  } catch {
    return null;
  }
}
