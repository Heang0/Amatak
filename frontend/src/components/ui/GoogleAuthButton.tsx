'use client';

import { useResolvedThemeStyle } from '@/lib/hooks/useResolvedThemeStyle';
import { startSocialLogin } from '@/lib/startSocialLogin';

import { memo, useState, useEffect, useRef } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import { useRouter } from '@/navigation';

interface GoogleAuthButtonProps {
  isKm?: boolean;
  role: 'store_admin' | 'customer';
  redirectPath?: string;
  onError?: (msg: string) => void;
  onSuccess?: (data: any) => void; // custom handler — bypasses default store + redirect
}

function CustomGoogleButton({
  isKm,
  role,
  redirectPath,
  onError,
  onSuccess,
}: GoogleAuthButtonProps) {
  const router = useRouter();
  const theme = useResolvedThemeStyle();
  const setUser = useAuthStore((state) => state.setUser);
  const storeId = useCustomerAuthStore((state) => state.activeStoreId);
  const [loading, setLoading] = useState(false);

  const container = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      const next = Math.round(Math.min(400, Math.max(200, element.clientWidth)));
      setWidth(current => current === next ? current : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const handleCredential = async (credential?: string) => {
    const requestStoreId = storeId;
    if (!credential || pending.current) return;
    if (role === 'customer' && !requestStoreId) {
      onError?.('The storefront is still loading. Please try again.');
      return;
    }
    pending.current = true;
    setLoading(true);
    try {
      const loginPayload = {
        credential,
        role,
        ...(role === 'customer' && requestStoreId ? { storeId: requestStoreId } : {}),
      };
      let res = await startSocialLogin('google', JSON.stringify(loginPayload));
      let data = await res.json().catch(() => null);
      if (res.status === 401 && data?.message === 'Authenticator code required or invalid') {
        const otp = window.prompt(isKm ? 'បញ្ចូលលេខកូដបញ្ជាក់ពីកម្មវិធី Authenticator' : 'Enter your authenticator code');
        if (!otp) return;
        res = await startSocialLogin('google', JSON.stringify({ ...loginPayload, otp }));
        data = await res.json().catch(() => null);
      }
      if (!res.ok || !data?.token || data.role !== role) {
        throw new Error(data?.message || (isKm ? 'ការចូលដោយប្រើ Google បានបរាជ័យ' : 'Google login failed'));
      }
      if (role === 'customer' && useCustomerAuthStore.getState().activeStoreId !== requestStoreId) {
        return;
      }
      if (onSuccess) {
        onSuccess(data);
      } else {
        setUser(data);
        router.push(redirectPath || '/admin');
      }
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Google login failed');
    } finally {
      pending.current = false;
      setLoading(false);
    }
  };

  return (
    <div ref={container} className="relative flex h-11 w-full min-w-0 items-center justify-center overflow-hidden rounded-xl [&>div]:w-full [&>div]:rounded-xl [&>div>div]:rounded-xl [&_iframe]:rounded-xl" aria-busy={loading}>
      {loading && (
        <span role="status" className="absolute inset-0 flex items-center justify-center gap-2 text-sm">
          <span className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
          {isKm ? 'កំពុងភ្ជាប់ Google...' : 'Connecting to Google...'}
        </span>
      )}
      {width > 0 && (
        <GoogleLogin
          containerProps={{ className: loading ? 'invisible' : undefined }}
          width={width}
          shape={role === 'customer' && theme === 'soft-rounded' ? 'pill' : 'rectangular'}
          text="continue_with"
          onSuccess={({ credential }) => handleCredential(credential)}
          onError={() => onError?.(isKm ? 'ការចូលដោយប្រើ Google បានបរាជ័យ' : 'Google login failed')}
        />
      )}
    </div>
  );
}

function GoogleAuthButton(props: GoogleAuthButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) return <span role="alert">Google login is unavailable.</span>;

  return (
    <GoogleOAuthProvider
      clientId={clientId}
      locale={props.isKm ? 'km' : 'en'}
      onScriptLoadError={() => props.onError?.('Google Sign-In could not load. Please reload the page.')}
    >
      <CustomGoogleButton {...props} />
    </GoogleOAuthProvider>
  );
}

export default memo(GoogleAuthButton);
