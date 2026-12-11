import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useTitle } from '../lib/useTitle';

/** Sign-in and account creation share one layout; `mode` decides which form shows. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { session, expired, login, register } = useAuth();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isLogin = mode === 'login';
  useTitle(isLogin ? 'Sign in' : 'Create account');

  // Send people back to the page they were trying to open before signing in.
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (session) return <Navigate to={from} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email'));
    const password = String(form.get('password'));
    setBusy(true);
    setError('');
    try {
      if (isLogin) await login(email, password);
      else await register(String(form.get('name')), email, password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-ink p-8 text-white sm:p-12">
        <p className="font-display text-xl font-extrabold">Admit One</p>
        <div className="my-12 lg:my-0">
          <div className="admit-ticket" aria-hidden="true">
            <span>ADMIT</span>
            <span>ONE</span>
          </div>
          <h1 className="mt-10 max-w-md font-display text-4xl font-bold leading-[1.05] sm:text-5xl">
            Concerts, talks, matches and plays across India. Book your tickets in two clicks.
          </h1>
        </div>
        <p className="text-sm text-white/60">Tickets are held the moment you book and can be cancelled until doors open.</p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5" noValidate={false}>
          <div>
            <h2 className="font-display text-3xl font-bold">{isLogin ? 'Sign in' : 'Create your account'}</h2>
            <p className="mt-2 text-ink-soft">
              {isLogin ? 'New here? ' : 'Already have an account? '}
              <Link to={isLogin ? '/register' : '/login'} state={location.state} className="font-semibold text-ultra underline-offset-4 hover:underline">
                {isLogin ? 'Create an account' : 'Sign in'}
              </Link>
            </p>
          </div>

          {expired && isLogin && (
            <p role="status" className="rounded-xl bg-ultra/10 px-4 py-3 text-sm font-semibold text-ultra">
              Your session expired. Sign in again to continue.
            </p>
          )}

          {!isLogin && (
            <label className="block">
              <span className="label">Name</span>
              <input name="name" required autoComplete="name" className="field" />
            </label>
          )}
          <label className="block">
            <span className="label">Email</span>
            <input name="email" type="email" required autoComplete="email" className="field" />
          </label>
          <div>
            <label htmlFor="password" className="label">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={isLogin ? undefined : 8}
                maxLength={isLogin ? undefined : 72}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="field pr-20"
              />
              <button
                type="button"
                className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:text-ink"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {!isLogin && <span className="mt-1.5 block text-sm text-ink-soft">8 to 72 characters.</span>}
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-marquee/10 px-4 py-3 text-sm font-semibold text-marquee">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'One moment…' : isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>
      </section>
    </div>
  );
}
