import { useRef, useState, type FormEvent } from 'react';
import { API_ROUTES } from '@devconnect/shared';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useLoginMutation } from '../hooks/useAuth';
import { ApiClientError, buildApiUrl } from '../lib/api';
import { validateLoginForm, type LoginFormErrors } from '../lib/validation';
import { useAppStore } from '../store/useAppStore';

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.71-.23.71-.5 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.05.07 1.61 1.08 1.61 1.08.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.27-.47-1.34.1-2.79 0 0 .88-.28 2.89 1.08a10.03 10.03 0 0 1 5.26 0c2.01-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.79.67.74 1.08 1.67 1.08 2.82 0 4.03-2.45 4.92-4.79 5.18.38.32.71.96.71 1.94 0 1.4-.01 2.53-.01 2.88 0 .28.19.61.72.5A10.5 10.5 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
    </svg>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLoginMutation();
  const { rememberMe, setRememberMe, authNotice, clearAuthNotice } = useAppStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const serverErrorMessage =
    loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : loginMutation.error instanceof Error
        ? loginMutation.error.message
        : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthNotice();

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);

    if (errors.email) {
      emailRef.current?.focus();
      return;
    }
    if (errors.password) {
      passwordRef.current?.focus();
      return;
    }

    try {
      await loginMutation.mutateAsync({
        email: email.trim(),
        password,
        rememberMe,
      });

      const state = location.state as { from?: { pathname?: string } } | null;
      const redirectTo =
        state?.from?.pathname && state.from.pathname !== '/login' ? state.from.pathname : '/';
      navigate(redirectTo, { replace: true });
    } catch {
      // Error state is rendered via loginMutation.error
    }
  };

  return (
    <AuthLayout
      title="Sign in to DevConnect"
      subtitle="Enter your account credentials to access your developer workspace."
      footer={
        <>
          New to DevConnect?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#1E3A8A] underline-offset-4 hover:text-[#1D4ED8] hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      {authNotice && !serverErrorMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-[#0A192F]"
        >
          {authNotice}
        </div>
      ) : null}

      {serverErrorMessage ? (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {serverErrorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-[#0A192F]">
            Email address
          </label>
          <input
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="name@company.com…"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            aria-invalid={fieldErrors.email ? 'true' : 'false'}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
              fieldErrors.email
                ? 'border-rose-500 focus-visible:outline-rose-600'
                : 'border-slate-300 focus:border-[#1E3A8A]'
            }`}
          />
          {fieldErrors.email ? (
            <p
              id="login-email-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-[#0A192F]">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password…"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={fieldErrors.password ? 'true' : 'false'}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              className={`block w-full rounded-lg border bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 ${
                fieldErrors.password
                  ? 'border-rose-500 focus-visible:outline-rose-600'
                  : 'border-slate-300 focus:border-[#1E3A8A]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-500 hover:text-[#0A192F]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p
              id="login-password-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              id="login-remember"
              name="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#0A192F]"
            />
            <span>Keep me signed in for 7 days</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A192F] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#132C4E] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loginMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium tracking-[0.06em] text-slate-500 uppercase">or</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <a
        href={buildApiUrl(API_ROUTES.AUTH.GITHUB)}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0A192F] transition-colors hover:border-slate-400 hover:bg-slate-50"
      >
        <GitHubMark />
        <span>Continue with GitHub</span>
      </a>
    </AuthLayout>
  );
}
