'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { Link, useRouter } from '@/navigation';
import GoogleAuthButton from '@/components/ui/GoogleAuthButton';

export default function LoginPage() {
  const t = useTranslations('Index');
  const router = useRouter();
  const params = useParams();
  const isKm = params?.locale === 'km';
  const setUser = useAuthStore((state) => state.setUser);
  
  const [needsOtp, setNeedsOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`/api/auth/login`, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, otp: needsOtp ? otp : undefined }),
      });

      const data = await res.json();

      if (res.status === 401 && data?.message === 'Authenticator code required or invalid') {
        setNeedsOtp(true);
        setOtp('');
        if (needsOtp) setError(isKm ? '???????????????????' : 'Invalid authenticator code');
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || 'Login failed');
      }

      setUser(data);
      
      if (data.role === 'store_admin') {
        router.push('/admin');
      } else {
        router.push('/');
      }
      
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-gray-50 dark:bg-[#050505] flex flex-col justify-center transition-colors duration-300 overflow-y-auto">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-6">
          <Link href="/">
            <img 
              src="/logo/logo-website.png" 
              alt="Amatak Logo" 
              className="h-14 w-auto object-contain" 
            />
          </Link>
        </div>
        <h2 className="mt-2 text-center text-3xl font-extrabold text-gray-900 dark:text-white">
          {t('login')} to Amatak
        </h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-[#111111] py-8 px-4 shadow-xl sm:rounded-[2rem] sm:px-10 border border-gray-100 dark:border-gray-800">
          
          <form className="space-y-6" onSubmit={handleLogin}>
            {error && (
              <div className="w-full bg-red-50 dark:bg-red-900/20 text-red-500 dark:text-red-400 p-3 rounded-lg text-sm text-center border border-red-200 dark:border-red-800/50">
                {error}
              </div>
            )}
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email address</label>
              <div className="mt-1">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl shadow-sm bg-white dark:bg-[#050505] text-gray-900 dark:text-white focus:outline-none focus:ring-[#E84C3D] focus:border-[#E84C3D] sm:text-sm transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Password</label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-xl shadow-sm bg-white dark:bg-[#050505] text-gray-900 dark:text-white focus:outline-none focus:ring-[#E84C3D] focus:border-[#E84C3D] sm:text-sm transition-colors"
                />
              </div>
            </div>

            <div>
              {needsOtp && (
                <input className="w-full border bg-transparent p-3" name="otp" inputMode="numeric"
                  autoComplete="one-time-code" required autoFocus maxLength={6} value={otp} onChange={e => setOtp(e.target.value)}
                  placeholder={isKm ? '?????????????' : 'Authenticator code'} />
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-[#E84C3D] hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#E84C3D] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Logging in...' : t('login')}
              </button>
            </div>
          </form>

          <div className="mt-5 mb-5">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200 dark:border-gray-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="px-3 bg-white dark:bg-[#111111] text-gray-400 dark:text-gray-500 font-bold">
                  {isKm ? 'ឬ' : 'or'}
                </span>
              </div>
            </div>

            <div className="mt-5">
              <GoogleAuthButton isKm={isKm} role="store_admin" onError={(err) => setError(err)} />
            </div>
          </div>
            
          <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-4 mb-4">
            {isKm 
              ? <>តាមរយៈការចូលប្រើ អ្នកយល់ព្រមនឹង <Link href="#" className="text-[#E84C3D] hover:underline">លក្ខខណ្ឌសេវាកម្ម</Link> និង <Link href="#" className="text-[#E84C3D] hover:underline">គោលការណ៍ឯកជនភាព</Link> របស់ Amatak។</>
              : <>By logging in, you agree to Amatak's <Link href="#" className="text-[#E84C3D] hover:underline">Terms of Service</Link> and <Link href="#" className="text-[#E84C3D] hover:underline">Privacy Policy</Link>.</>
            }
          </p>

          <div className="w-full border-t border-gray-100 dark:border-gray-800 pt-4">
            <Link href="/register" className="w-full flex justify-center py-2.5 px-4 border border-gray-300 dark:border-gray-700 rounded-xl shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-[#050505] hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
              {t('register')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
