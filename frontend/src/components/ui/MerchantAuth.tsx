'use client';

import TelegramIcon from '@/components/ui/TelegramIcon';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale } from 'next-intl';
import { ArrowRight, Eye, EyeOff, Globe, Loader2, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { Link, useRouter } from '@/navigation';
import { useAuthStore } from '@/lib/store/useAuthStore';
import GoogleAuthButton from './GoogleAuthButton';

const field = 'block w-full min-w-0 rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-3 text-[16px] leading-6 text-slate-950 placeholder:text-slate-400 outline-none transition focus:border-[#dc4236] focus:ring-4 focus:ring-red-500/10 dark:border-slate-700 dark:bg-[#14171e] dark:text-white';
const icon = 'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400';
const action = 'font-semibold text-[#bd352a] hover:underline underline-offset-4 dark:text-[#ff9186]';
const hasGoogle = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export default function MerchantAuth({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' }) {
  const register = mode === 'register';
  const km = useLocale() === 'km';
  const t = (en: string, kh: string) => km ? kh : en;
  const router = useRouter();
  const setUser = useAuthStore(state => state.setUser);
  const [visible, setVisible] = useState(false);
  const forgot = mode === 'forgot';
  const reset = mode === 'reset';
  const recovery = forgot || reset;
  const newPassword = register || reset;
  const [done, setDone] = useState(false);
  const token = useRef('');
  useEffect(() => {
    if (reset && window.location.hash) {
      token.current = window.location.hash.slice(1);
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, [reset]);
  const [otp, setOtp] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checked, setChecked] = useState(false);
  const tooLong = newPassword && new TextEncoder().encode(password).length > 72;
  const short = newPassword && Array.from(password).length < 12;
  const mismatch = newPassword && password !== confirm;
  const showMismatch = mismatch && checked;
  const loginLabel = t('Sign in', 'ចូលគណនី');
  const registerLabel = t('Create account', 'បង្កើតគណនី');
  const fallback = t('Could not connect. Please try again.', 'មិនអាចភ្ជាប់បានទេ។ សូមសាកល្បងម្ដងទៀត។');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setChecked(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email')).trim();
    const name = String(form.get('name') || '').trim();
    if (register && !name) {
      setError(t('Enter your full name.', 'សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក។'));
      e.currentTarget.querySelector<HTMLInputElement>('#name')?.focus();
      return;
    }
    if (short || tooLong || mismatch) {
      e.currentTarget.querySelector<HTMLInputElement>(short || tooLong ? '#password' : '#confirm')?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/' + (recovery ? mode + '-password' : mode), {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forgot ? { email, locale: km ? 'km' : 'en' } : reset ? { token: token.current, password } : { email, password, ...(register ? { name, role: 'store_admin' } : {}), otp: otp ?? undefined }),
      });
      if (res.status === 429) {
        setError(t('Too many attempts. Try again in 15 minutes.', 'សូមសាកល្បងម្ដងទៀតក្នុងរយៈពេល ១៥ នាទី។'));
        return;
      }
      if (recovery) {
        if (res.ok) {
          token.current = '';
          setPassword('');
          setConfirm('');
          setDone(true);
        } else if (reset && res.status === 400) {
          setError(t('This link is invalid or expired. Request a new link.', 'តំណនេះមិនត្រឹមត្រូវ ឬផុតកំណត់។ សូមស្នើសុំតំណថ្មី។'));
        } else {
          setError(t('Password recovery is unavailable. Please try again later.', 'មិនអាចកំណត់ពាក្យសម្ងាត់ឡើងវិញបានទេ។ សូមព្យាយាមម្ដងទៀតនៅពេលក្រោយ។'));
        }
        return;
      }
      const data = await res.json();
      if (!register && res.status === 401 && data.message === 'Authenticator code required or invalid') {
        if (otp !== null) setError(t('Check your authenticator code.', 'សូមពិនិត្យលេខកូដបញ្ជាក់របស់អ្នក។'));
        setOtp('');
        return;
      }
      if (!res.ok || !data.token) {
        if (data.message === 'User already exists') setError(t('This email is already registered. Sign in below.', 'អ៊ីមែលនេះបានចុះឈ្មោះរួចហើយ។ សូមចូលគណនីខាងក្រោម។'));
        else if (res.status === 401) setError(t('Check your email and password.', 'សូមពិនិត្យអ៊ីមែល និងពាក្យសម្ងាត់របស់អ្នក។'));
        else setError(fallback);
        return;
      }
      setUser(data);
      router.replace(register ? '/admin/setup' : data.role === 'store_admin' ? '/admin' : '/');
    } catch {
      setError(fallback);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main data-mode={mode} lang={km ? 'km' : 'en'} className="group/auth flex min-h-screen min-h-[100svh] flex-col bg-[#f6f7fa] text-slate-900 dark:bg-[#0c0e13] dark:text-white">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-2 sm:px-10 sm:py-3">
        <Link href="/" aria-label={t('Amatak home', 'ទំព័រដើម Amatak')} className="rounded-lg dark:bg-white dark:px-2 dark:py-1.5">
          <img src="/logo/logo-website.png" alt="Amatak" className="h-8 w-auto max-w-[130px] object-contain sm:h-9" />
        </Link>
        {!reset && <Link href={forgot ? '/login/forgot' : register ? '/register' : '/login'} locale={km ? 'en' : 'km'} lang={km ? 'en' : 'km'}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10">
          <Globe size={16} aria-hidden />{km ? 'English' : 'ខ្មែរ'}
        </Link>}
      </header>
      <div className="flex flex-1 items-start justify-center px-3 pb-4 pt-[clamp(4px,calc(40svh-270px),160px)] sm:px-6">
        <section aria-labelledby="account-title" className="w-full min-w-0 max-w-[460px] rounded-3xl border border-slate-200/80 bg-white px-5 py-5 shadow-[0_12px_48px_-24px_rgba(15,23,42,0.18)] sm:px-7 dark:border-white/10 dark:bg-[#161a22]">
          <h1 id="account-title" className="text-balance text-2xl font-bold leading-8 tracking-tight">
            {forgot ? t('Forgot password?', 'ភ្លេចពាក្យសម្ងាត់?') : reset ? t('Reset password', 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ') : register ? t('Create your account', 'បង្កើតគណនីរបស់អ្នក') : t('Welcome back', 'សូមស្វាគមន៍មកវិញ')}
          </h1>
          {recovery && <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {forgot ? t('Enter your store email to request a reset link.', 'បញ្ចូលអ៊ីមែលហាងរបស់អ្នកដើម្បីស្នើសុំតំណកំណត់ពាក្យសម្ងាត់ឡើងវិញ។') :
              t('Choose a new password for your store.', 'ជ្រើសរើសពាក្យសម្ងាត់ថ្មីសម្រាប់ហាងរបស់អ្នក។')}
          </p>}
          {!recovery && hasGoogle && <>
            <div className="mt-6 min-h-10">
              <GoogleAuthButton isKm={km} role="store_admin" redirectPath={register ? '/admin/setup' : '/admin'} onError={setError} />
            </div>
            <div className="mt-5 group-data-[mode=register]/auth:mt-2 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />{t('or use email', 'ឬប្រើអ៊ីមែល')}<span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            </div>
          </>}
          {done ? <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
            {forgot ? t('If your account uses a password, check your inbox and spam folder. The link expires in 15 minutes.', 'បើគណនីរបស់អ្នកប្រើពាក្យសម្ងាត់ សូមពិនិត្យអ៊ីមែល និងថតសារឥតបានការ។ តំណនឹងផុតកំណត់ក្នុងរយៈពេល ១៥ នាទី។')
              : t('Password updated. Sign in with your new password.', 'បានប្ដូរពាក្យសម្ងាត់ហើយ។ សូមចូលដោយប្រើពាក្យសម្ងាត់ថ្មី។')}
          </p> : <form className="mt-5 space-y-4 group-data-[mode=register]/auth:mt-2 group-data-[mode=register]/auth:space-y-2.5 group-data-[mode=register]/auth:[&_input]:py-[9px] group-data-[mode=register]/auth:[&_.relative]:mt-1 text-sm font-medium" onSubmit={submit} onChange={() => setError('')}>
            {register && <div>
              <label htmlFor="name">{t('Full name', 'ឈ្មោះពេញ')}</label>
              <div className="relative mt-1.5"><UserRound className={icon} size={18} aria-hidden />
                <input className={field} id="name" name="name" autoComplete="name" required />
              </div>
            </div>}
            {!reset && <div>
              <label htmlFor="email">{t('Email address', 'អ៊ីមែល')}</label>
              <div className="relative mt-1.5"><Mail className={icon} size={18} aria-hidden />
                <input className={field} name="email" id="email" type="email" autoCapitalize="none" autoComplete={register ? 'email' : 'username'} placeholder="you@example.com" required onChange={() => setOtp(null)} />
              </div>
            </div>}
            {!forgot && <div>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <label htmlFor="password">{t('Password', 'ពាក្យសម្ងាត់')}</label>
                {mode === 'login' && <Link href="/login/forgot" className={action + ' -my-2 py-2'}>
                  {t('Forgot password?', 'ភ្លេចពាក្យសម្ងាត់?')}
                </Link>}
              </div>
              <div className="relative mt-1.5"><LockKeyhole className={icon} size={18} aria-hidden />
                <input type={visible ? 'text' : 'password'} id="password" name="password" autoComplete={newPassword ? 'new-password' : 'current-password'}
                  className={field + ' !pr-12'} value={password} onChange={e => { setPassword(e.target.value); setOtp(null); }}
                  aria-describedby={newPassword ? 'requirements' : undefined} aria-invalid={tooLong || (checked && short)} required />
                <button type="button" aria-label={visible ? t('Hide password', 'លាក់ពាក្យសម្ងាត់') : t('Show password', 'បង្ហាញពាក្យសម្ងាត់')}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white" onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {newPassword && <p id="requirements" className={'mt-1.5 text-xs font-normal leading-5 ' + (tooLong || (checked && short) ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400')}>
                {tooLong ? t('Shorten your password to 72 bytes or fewer.', 'សូមកាត់បន្ថយពាក្យសម្ងាត់ឱ្យនៅត្រឹម ៧២ បៃ។') : t('Use at least 12 characters.', 'ប្រើយ៉ាងតិច ១២ តួអក្សរ។')}
              </p>}
            </div>}
            {newPassword && <div>
              <label htmlFor="confirm">{t('Confirm password', 'បញ្ជាក់ពាក្យសម្ងាត់')}</label>
              <div className="relative mt-1.5"><LockKeyhole className={icon} size={18} aria-hidden />
                <input type={visible ? 'text' : 'password'} id="confirm" name="confirm" autoComplete="new-password" className={field} required
                  value={confirm} onChange={e => setConfirm(e.target.value)} onBlur={() => { if (confirm) setChecked(true); }}
                  aria-invalid={showMismatch} aria-describedby={showMismatch ? 'mismatch' : undefined} />
              </div>
              {showMismatch && <p role="alert" id="mismatch" className="mt-2 text-xs text-red-600 dark:text-red-400">{t('Passwords do not match.', 'ពាក្យសម្ងាត់មិនដូចគ្នាទេ។')}</p>}
            </div>}
            {otp !== null && <div>
              <label htmlFor="otp">{t('Authenticator code', 'លេខកូដបញ្ជាក់')}</label>
              <input id="otp" name="otp" inputMode="numeric" autoComplete="one-time-code" value={otp} autoFocus required pattern="[0-9]{6}" maxLength={6}
                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} className={field + ' mt-1.5 !pl-4 tracking-widest'} />
            </div>}
            {error && <p role="alert" className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
            <button type="submit" disabled={busy} className="flex min-h-[50px] group-data-[mode=register]/auth:min-h-11 group-data-[mode=register]/auth:py-2 w-full items-center justify-center gap-2 rounded-xl bg-[#d23d30] px-4 py-3 font-bold text-white transition hover:bg-[#b53026] disabled:opacity-70">
              {busy ? <Loader2 className="animate-spin" size={18} /> : null}
              {forgot ? t('Send reset link', 'ផ្ញើតំណ') : reset ? t('Save password', 'រក្សាទុកពាក្យសម្ងាត់') : register ? registerLabel : loginLabel}{!busy && <ArrowRight size={18} aria-hidden />}
            </button>
          </form>}
          {reset && !done && <Link className={action + ' mt-4 block text-center text-sm'} href="/login/forgot">{t('Request a new link', 'ស្នើសុំតំណថ្មី')}</Link>}
          {forgot && error && <a className={action + ' mt-4 flex items-center justify-center gap-2 text-sm'} href="https://t.me/Emma_Heang"><TelegramIcon />Telegram</a>}
          <p className="mt-6 group-data-[mode=register]/auth:mt-3 text-center text-sm leading-6 text-slate-600 dark:text-slate-300">
            {recovery ? '' : register ? t('Already have an account?', 'មានគណនីរួចហើយ?') : t('New to Amatak?', 'មិនទាន់មានគណនី?')}{' '}
            <Link href={newPassword || forgot ? '/login' : '/register'} className={action}>{newPassword || forgot ? loginLabel : registerLabel}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
