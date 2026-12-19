const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function startSocialLogin(provider: 'google' | 'telegram/session', body?: string) {
  // The local API briefly stops accepting connections when node --watch restarts.
  const delays = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(api)
    ? [400, 900, 1800, 2400]
    : [];

  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch('/api/auth/' + provider, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      if (attempt >= delays.length) {
        throw new Error('Cannot reach the sign-in service. Please try again shortly.');
      }
      await new Promise(resolve => setTimeout(resolve, delays[attempt]));
    }
  }
}
