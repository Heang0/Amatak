import type { CustomerInfo } from '@/lib/store/useCustomerAuthStore';

export async function loginTelegramMiniApp(
  storeId: string,
  initData: string
): Promise<CustomerInfo> {
  const scope = storeId.trim().toLowerCase();

  if (!/^[a-f0-9]{24}$/.test(scope)) {
    throw new Error('Invalid store scope');
  }

  if (!initData || initData.length > 8192) {
    throw new Error('Invalid Telegram authentication data');
  }

  const bytes = new TextEncoder().encode(initData);

  const encoded = btoa(
    Array.from(bytes, byte => String.fromCharCode(byte)).join('')
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  if (encoded.length > 9000) {
    throw new Error('Telegram authentication data is too large');
  }

  const response = await fetch('/api/auth/telegram/mini-app', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Amatak-Store-Id': scope,
    },
    body: JSON.stringify({
      storeId: scope,
      initData: encoded,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    if (response.status === 503) {
      throw new Error('MINI_APP_LOGIN_DISABLED');
    }

    if (response.status === 409) {
      throw new Error('TELEGRAM_AUTH_REPLAY');
    }

    throw new Error('TELEGRAM_LOGIN_FAILED');
  }

  const result = await response.json();
  const user = result?.user;

  if (
    result?.status !== 'authenticated' ||
    typeof user?._id !== 'string' ||
    typeof user?.token !== 'string' ||
    user.role !== 'customer' ||
    user.merchantTelegramCustomer !== true ||
    user.storeId !== scope
  ) {
    throw new Error('INVALID_CUSTOMER_SESSION');
  }

  return user as CustomerInfo;
}
