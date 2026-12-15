'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
import {
  signInWithFirebaseEmail,
  signInWithFirebaseGoogle,
} from '@/lib/firebase/auth-client';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect &&
    rawRedirect.startsWith('/') &&
    !rawRedirect.startsWith('//') &&
    !rawRedirect.startsWith('/\\')
      ? rawRedirect
      : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(urlError);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateClient = () => {
    const errors: Record<string, string> = {};
    if (!email.trim()) {
      errors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const result = await signInWithFirebaseEmail({
        email: email.trim().toLowerCase(),
        password,
        redirect: redirectTarget,
      });

      if (!result.success) {
        if (result.error) setFormError(result.error);
        setIsSubmitting(false);
        return;
      }

      router.push(result.redirectTo || redirectTarget || '/dashboard');
      router.refresh();
    } catch {
      setFormError('Unable to connect to the login service. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setFieldErrors({});
    setIsGoogleSubmitting(true);

    try {
      const result = await signInWithFirebaseGoogle({
        redirect: redirectTarget,
      });

      if (!result.success) {
        if (result.error) setFormError(result.error);
        setIsGoogleSubmitting(false);
        return;
      }

      router.push(result.redirectTo || redirectTarget || '/dashboard');
      router.refresh();
    } catch {
      setFormError('Google sign-in failed. Please try again.');
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 flex flex-col items-center justify-center relative">
      {/* Decorative floating yarn balls */}
      <div
        className="hidden md:block absolute right-12 top-20 w-20 h-20 rounded-full border-3 border-ink bg-pink animate-bounce shadow-[4px_4px_0_#2A2528] pointer-events-none"
        style={{ animationDuration: '4s' }}
        aria-hidden="true"
      />
      <div
        className="hidden md:block absolute left-12 bottom-24 w-14 h-14 rounded-full border-3 border-ink bg-butter animate-bounce shadow-[4px_4px_0_#2A2528] pointer-events-none"
        style={{ animationDuration: '3.2s' }}
        aria-hidden="true"
      />

      <div className="w-full max-w-[460px] flex flex-col gap-5">
        <div className="flex justify-center mb-2">
          <Link href="/" aria-label="loop Home">
            <Logo size="lg" />
          </Link>
        </div>

        {/* ── Auth Card ── */}
        <div className="c bg-card p-7 sm:p-9 flex flex-col gap-4 relative">
          {/* Tab switcher */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href="/login"
              className="tb on bg-butter min-h-11 !flex items-center justify-center whitespace-nowrap px-2 text-center"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="tb bg-card min-h-11 !flex items-center justify-center whitespace-nowrap px-2 text-center"
            >
              Sign up
            </Link>
          </div>

          <h1 className="font-display font-bold text-3xl text-ink mt-1">
            Welcome back
          </h1>

          {/* Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting || isGoogleSubmitting}
            className="bt bg-card flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60"
          >
            <span className="w-7 h-7 rounded-full border-3 border-ink bg-pink inline-flex items-center justify-center font-bold text-xs shrink-0">
              G
            </span>
            {isGoogleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <p className="font-display font-bold text-center text-xs text-ink/60 my-0.5">
            or with email
          </p>

          {/* Form Error Banner */}
          {formError && (
            <div
              role="alert"
              className="tag bg-pink text-xs px-3 py-2 leading-relaxed"
            >
              {formError}
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="em"
                className="font-display font-bold text-sm block mb-1"
              >
                Email
              </label>
              <input
                id="em"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="in"
                required
              />
              {fieldErrors.email && (
                <p className="text-xs font-bold text-red-600 mt-1">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="pw"
                  className="font-display font-bold text-sm"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs font-bold text-ink underline"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="pw"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                className="in"
                required
              />
              {fieldErrors.password && (
                <p className="text-xs font-bold text-red-600 mt-1">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="bt bg-sage text-lg mt-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          <p className="text-xs text-ink/70 text-center mt-1">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="font-bold underline text-ink">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
