import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useRegisterMutation } from '../hooks/useAuth';
import { ApiClientError } from '../lib/api';
import { validateRegisterForm, type RegisterFormErrors } from '../lib/validation';

export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFormErrors>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);

  const serverErrorMessage =
    registerMutation.error instanceof ApiClientError
      ? registerMutation.error.message
      : registerMutation.error instanceof Error
        ? registerMutation.error.message
        : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateRegisterForm({
      name,
      username,
      email,
      password,
      confirmPassword,
      termsAccepted,
    });
    setFieldErrors(errors);

    if (errors.name) {
      nameRef.current?.focus();
      return;
    }
    if (errors.username) {
      usernameRef.current?.focus();
      return;
    }
    if (errors.email) {
      emailRef.current?.focus();
      return;
    }
    if (errors.password) {
      passwordRef.current?.focus();
      return;
    }
    if (errors.confirmPassword) {
      confirmPasswordRef.current?.focus();
      return;
    }
    if (errors.termsAccepted) {
      termsRef.current?.focus();
      return;
    }

    try {
      await registerMutation.mutateAsync({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
      });
      navigate('/', { replace: true });
    } catch {
      // Error state is rendered via registerMutation.error
    }
  };

  return (
    <AuthLayout
      title="Create your developer account"
      subtitle="Join DevConnect to build your developer profile and project portfolio."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#1E3A8A] underline-offset-4 hover:text-[#1D4ED8] hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      {serverErrorMessage ? (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {serverErrorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-name" className="block text-sm font-medium text-[#0A192F]">
              Full name
            </label>
            <input
              ref={nameRef}
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Adarsh Gowda…"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
              }}
              aria-invalid={fieldErrors.name ? 'true' : 'false'}
              aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
              className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
                fieldErrors.name ? 'border-rose-500' : 'border-slate-300 focus:border-[#1E3A8A]'
              }`}
            />
            {fieldErrors.name ? (
              <p
                id="register-name-error"
                role="alert"
                className="mt-1 text-xs font-medium text-rose-700"
              >
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="register-username" className="block text-sm font-medium text-[#0A192F]">
              Username
            </label>
            <input
              ref={usernameRef}
              id="register-username"
              name="username"
              type="text"
              autoComplete="username"
              spellCheck={false}
              placeholder="adarsh_dev…"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: undefined }));
              }}
              aria-invalid={fieldErrors.username ? 'true' : 'false'}
              aria-describedby={fieldErrors.username ? 'register-username-error' : undefined}
              className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
                fieldErrors.username ? 'border-rose-500' : 'border-slate-300 focus:border-[#1E3A8A]'
              }`}
            />
            {fieldErrors.username ? (
              <p
                id="register-username-error"
                role="alert"
                className="mt-1 text-xs font-medium text-rose-700"
              >
                {fieldErrors.username}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="block text-sm font-medium text-[#0A192F]">
            Email address
          </label>
          <input
            ref={emailRef}
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            placeholder="name@company.com…"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            aria-invalid={fieldErrors.email ? 'true' : 'false'}
            aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
            className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 ${
              fieldErrors.email ? 'border-rose-500' : 'border-slate-300 focus:border-[#1E3A8A]'
            }`}
          />
          {fieldErrors.email ? (
            <p
              id="register-email-error"
              role="alert"
              className="mt-1 text-xs font-medium text-rose-700"
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="register-password" className="block text-sm font-medium text-[#0A192F]">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              ref={passwordRef}
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Minimum 8 characters…"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              aria-invalid={fieldErrors.password ? 'true' : 'false'}
              aria-describedby={fieldErrors.password ? 'register-password-error' : undefined}
              className={`block w-full rounded-lg border bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 ${
                fieldErrors.password ? 'border-rose-500' : 'border-slate-300 focus:border-[#1E3A8A]'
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
              id="register-password-error"
              role="alert"
              className="mt-1 text-xs font-medium text-rose-700"
            >
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-sm font-medium text-[#0A192F]"
          >
            Confirm password
          </label>
          <div className="relative mt-1.5">
            <input
              ref={confirmPasswordRef}
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password…"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                }
              }}
              aria-invalid={fieldErrors.confirmPassword ? 'true' : 'false'}
              aria-describedby={
                fieldErrors.confirmPassword ? 'register-confirm-password-error' : undefined
              }
              className={`block w-full rounded-lg border bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 ${
                fieldErrors.confirmPassword
                  ? 'border-rose-500'
                  : 'border-slate-300 focus:border-[#1E3A8A]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              aria-pressed={showConfirmPassword}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-500 hover:text-[#0A192F]"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.confirmPassword ? (
            <p
              id="register-confirm-password-error"
              role="alert"
              className="mt-1 text-xs font-medium text-rose-700"
            >
              {fieldErrors.confirmPassword}
            </p>
          ) : null}
        </div>

        <div className="pt-1">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600">
            <input
              ref={termsRef}
              id="register-terms"
              name="termsAccepted"
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked);
                if (fieldErrors.termsAccepted) {
                  setFieldErrors((p) => ({ ...p, termsAccepted: undefined }));
                }
              }}
              aria-invalid={fieldErrors.termsAccepted ? 'true' : 'false'}
              aria-describedby={fieldErrors.termsAccepted ? 'register-terms-error' : undefined}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0A192F]"
            />
            <span>
              I acknowledge the DevConnect developer community guidelines and understand my profile
              information will be stored securely.
            </span>
          </label>
          {fieldErrors.termsAccepted ? (
            <p
              id="register-terms-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {fieldErrors.termsAccepted}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={registerMutation.isPending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A192F] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#132C4E] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {registerMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account…</span>
            </>
          ) : (
            <span>Create account</span>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
