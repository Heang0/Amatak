'use client';
import { usePathname as useCheckoutPathname } from 'next/navigation';
import { passwordError, passwordHint } from '@/lib/passwordPolicy';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCustomerAuthStore } from '@/lib/store/useCustomerAuthStore';
import TelegramLoginWidget from '@/components/ui/TelegramLoginWidget';
import GoogleAuthButton from '@/components/ui/GoogleAuthButton';

export default function StoreCustomerAuthSkincareClean({ primaryColor, themeStyle, isKm }: { primaryColor: string, themeStyle: string, isKm: boolean }) {
  const checkoutPathname = useCheckoutPathname();
  const isCheckoutPage = /\/checkout\/?$/.test(checkoutPathname ?? '');

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const setCustomerInfo = useCustomerAuthStore(state => state.setCustomerInfo);
  const storeId = useCustomerAuthStore(state => state.activeStoreId);
  const searchParams = useSearchParams();
  const isSessionExpired = searchParams?.get('session') === 'expired';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId) {
      setError(isKm ? 'ហាងកំពុងផ្ទុក។ សូមព្យាយាមម្ដងទៀត។' : 'The storefront is still loading. Please try again.');
      return;
    }
    const issue = !isLogin && passwordError(password, isKm);
    if (issue) { setError(issue); return; }
    setError('');
    setLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const body = isLogin
        ? { email, password, role: 'customer', storeId }
        : { name, email, password, role: 'customer', storeId };

      const res = await fetch(endpoint, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Authentication failed');
      }

      // Check role safety if logging in
      if (isLogin && data.role !== 'customer') {
        throw new Error('Admins cannot log in as customers on the storefront.');
      }

      if (!data.storeId || data.storeId !== storeId) {
        throw new Error(isKm ? 'សម័យចូលប្រើមិនត្រឹមត្រូវសម្រាប់ហាងនេះ។ សូមព្យាយាមម្ដងទៀត។' : 'Could not verify your session for this store. Please try again.');
      }
      setSuccess(true);
      setCustomerInfo({
        _id: data._id,
        name: data.name,
        email: data.email,
        role: data.role,
        token: data.token,
        storeId: data.storeId,
        profilePic: data.profilePic,
        phone: data.phone,
        address: data.address,
        addresses: data.addresses,
      });

    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleTelegramResponse = async (response: any) => {
    setError('');
    setLoading(true);

    try {
      // NEW: Session-based flow - widget already returns authenticated user with token
      if (response.token && response._id) {
        if (!response.storeId || response.storeId !== storeId) {
          throw new Error(isKm ? 'សម័យចូលប្រើមិនត្រឹមត្រូវសម្រាប់ហាងនេះ។ សូមព្យាយាមម្ដងទៀត។' : 'Could not verify your session for this store. Please try again.');
        }
        setSuccess(true);
        setCustomerInfo({
          _id: response._id,
          name: response.name,
          email: response.email,
          role: response.role,
          token: response.token,
          storeId: response.storeId,
          profilePic: response.profilePic,
          phone: response.phone,
          address: response.address,
          addresses: response.addresses,
        });
        setLoading(false);
        return;
      }

      // LEGACY: Old Telegram widget hash verification flow
      const res = await fetch(`/api/auth/telegram`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...response, storeId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Telegram authentication failed');
      }

      if (!data.storeId || data.storeId !== storeId) {
        throw new Error(isKm ? 'សម័យចូលប្រើមិនត្រឹមត្រូវសម្រាប់ហាងនេះ។ សូមព្យាយាមម្ដងទៀត។' : 'Could not verify your session for this store. Please try again.');
      }
      setSuccess(true);
      setCustomerInfo({
        _id: data._id,
        name: data.name,
        email: data.email,
        role: data.role,
        token: data.token,
        storeId: data.storeId,
        profilePic: data.profilePic,
        phone: data.phone,
        address: data.address,
        addresses: data.addresses,
      });

    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const inputClass = `w-full px-4 py-3 rounded-xl bg-white dark:bg-[#111318] border text-sm font-medium focus:outline-none transition-colors ${
    themeStyle === 'neo-brutalism'
      ? 'border-2 border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] focus:shadow-none focus:translate-x-[4px] focus:translate-y-[4px]'
      : 'border-[#E5E5E5] dark:border-white/10 focus:border-current'
  }`;

  const socialFrameClass = '[&>div]:rounded-xl [&>div>div]:rounded-xl [&_iframe]:rounded-xl';

  const buttonClass = `w-full py-3.5 px-4 text-xs font-bold uppercase tracking-widest text-center transition-all rounded-xl ${
    themeStyle === 'neo-brutalism'
      ? 'border-2 border-black dark:border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-[4px_4px_0px_0px_rgba(255,255,255,1)] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] text-black bg-[#f0f0f0]'
      : 'hover:opacity-90 active:scale-[0.98]'
  }`;


  if (success) {
    return (
      <div className="w-full max-w-md mx-auto pt-16 pb-20 px-4 flex flex-col items-center justify-center animate-in fade-in zoom-in duration-300">
        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6 shadow-sm border border-green-200">
          <svg className="w-8 h-8 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2 tracking-tight">
          {isLogin ? (isKm ? 'ចូលគណនីជោគជ័យ!' : 'Sign In Successful!') : (isKm ? 'បង្កើតគណនីជោគជ័យ!' : 'Account Created!')}
        </h2>
        <p className="text-gray-500 font-medium animate-pulse">
          {isKm ? 'សូមរង់ចាំបន្តិច...' : 'Redirecting...'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto pt-8 pb-20 px-4">

      {/* Session expired banner */}
      {isSessionExpired && (
        <div className="mb-6 flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 text-amber-800 dark:text-amber-300 rounded-xl text-sm font-medium">
          <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
          <span>{isKm ? 'សម័យប្រើប្រាស់របស់អ្នកផុតកំណត់។ សូមចូលម្ដងទៀត។' : 'Your session has expired. Please sign in again.'}</span>
        </div>
      )}

      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900 dark:text-white mb-3 tracking-normal">
          {isLogin ? (isKm ? 'សូមស្វាគមន៍ត្រឡប់មកវិញ' : 'Welcome Back') : (isKm ? 'បង្កើតគណនី' : 'Create Account')}
        </h1>
        <p className="text-sm leading-6 text-gray-500 dark:text-gray-400">
          {isLogin
            ? (isCheckoutPage
                ? (isKm ? 'សូមចូលគណនី ដើម្បីបន្តការបញ្ជាទិញរបស់អ្នក។' : 'Sign in to continue your checkout.')
                : (isKm ? 'ចូលគណនីរបស់អ្នកដើម្បីមើលការបញ្ជាទិញ' : 'Sign in to view your orders'))
            : (isKm ? 'ចូលរួមជាមួយយើងដើម្បីទិញទំនិញ' : 'Join us to start shopping')}
        </p>
      </div>

      <div className="space-y-5 rounded-2xl border border-[#E5E5E5] bg-[#FAF9F6] p-5 sm:p-6 shadow-sm dark:border-white/10 dark:bg-[#111318]">
        {/* Social Login Buttons */}
        <div className={`space-y-3 ${socialFrameClass}`}>
          <TelegramLoginWidget
            botUsername={process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot'}
            onAuth={handleTelegramResponse}
            isKm={isKm}
          />

          <GoogleAuthButton
            isKm={isKm}
            role="customer"
            onError={(err) => setError(err)}
            onSuccess={(data) => {
              if (!data.storeId || data.storeId !== storeId) {
                setError(isKm ? 'សម័យចូលប្រើមិនត្រឹមត្រូវសម្រាប់ហាងនេះ។ សូមព្យាយាមម្ដងទៀត។' : 'Could not verify your session for this store. Please try again.');
                return;
              }
              setSuccess(true);
              setCustomerInfo({
                _id: data._id,
                name: data.name,
                email: data.email,
                role: data.role,
                token: data.token,
                storeId: data.storeId,
                profilePic: data.profilePic,
                phone: data.phone,
                address: data.address,
                addresses: data.addresses,
              });
            }}
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-gray-200 dark:bg-gray-800"></div>
          <span className="text-sm text-gray-500 font-medium uppercase tracking-wider">{isKm ? 'ឬ' : 'or'}</span>
          <div className="flex-1 h-px bg-gray-200 dark:bg-gray-800"></div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium border border-red-200 dark:border-red-900/30">
              {error}
            </div>
          )}

          {!isLogin && (
            <div>
              <label className="block text-sm font-bold text-gray-900 dark:text-gray-300 mb-1.5">{isKm ? 'ឈ្មោះ' : 'Name'}</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className={inputClass}
                placeholder={isKm ? 'បញ្ចូលឈ្មោះរបស់អ្នក' : 'Enter your name'}
                required={!isLogin}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-gray-900 dark:text-gray-300 mb-1.5">{isKm ? 'អ៊ីមែល' : 'Email Address'}</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className={inputClass}
              placeholder={isKm ? 'បញ្ចូលអ៊ីមែលរបស់អ្នក' : 'name@example.com'}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-900 dark:text-gray-300 mb-1.5">{isKm ? 'លេខសម្ងាត់' : 'Password'}</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className={inputClass}
              placeholder="••••••••"
              required
            />
            {!isLogin && <p className="mt-2 text-sm">{passwordHint(isKm)}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={buttonClass}
            style={themeStyle !== 'neo-brutalism' ? { backgroundColor: primaryColor || '#333', color: '#fff' } : undefined}
          >
            {loading ? '...' : isLogin ? (isKm ? 'ចូលគណនី' : 'Sign In') : (isKm ? 'បង្កើតគណនី' : 'Create Account')}
          </button>
        </form>

        <div className="text-center pt-2">
          <p className="text-gray-600 dark:text-gray-400 font-medium">
            {isLogin
              ? (isKm ? 'មិនទាន់មានគណនីមែនទេ? ' : "Don't have an account? ")
              : (isKm ? 'មានគណនីរួចហើយ? ' : "Already have an account? ")}
            <button
              onClick={() => { setIsLogin(!isLogin); setError(''); }}
              className="font-bold hover:underline"
              style={{ color: primaryColor || '#000' }}
            >
              {isLogin ? (isKm ? 'ចុះឈ្មោះ' : 'Sign Up') : (isKm ? 'ចូលគណនី' : 'Sign In')}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
