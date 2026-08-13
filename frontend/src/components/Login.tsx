import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, CaptchaPayload } from '../api/client';
import { CaptchaField } from './CaptchaField';
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';
import { BrassButton, BRASS, BRASS_DIM, INK, LINE, PAPER, STAMP_RED } from './UI';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const Login: React.FC = () => {
  const { login, sessionExpiredReason, clearSessionExpiredReason } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLockedOut, setIsLockedOut] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaPayload | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const trimmedEmail = email.trim();
  const emailError = trimmedEmail ? (EMAIL_PATTERN.test(trimmedEmail) ? null : 'Enter a valid admin email address.') : 'Admin email is required.';
  const passwordError = password ? null : 'Password is required.';
  const canSubmit = !emailError && !passwordError && !isLockedOut && Boolean(captcha);

  const fillDemoAdmin = () => {
    setEmail('admin@hostel.com');
    setPassword('admin123');
    setTouched({ email: false, password: false });
    setError(null);
    setIsLockedOut(false);
    clearSessionExpiredReason();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setError(null);
    clearSessionExpiredReason();

    if (!canSubmit) return;

    setSubmitting(true);
    try {
      const data = await api.login(trimmedEmail, password, captcha);
      setFailedAttempts(0);
      login(data.token, data.user);
    } catch (err: any) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      setCaptchaResetKey((key) => key + 1);
      setCaptcha(null);

      if (err.message?.includes('locked') || err.message?.includes('Too many failed login attempts')) {
        setIsLockedOut(true);
        setError('Security lockout: too many failed login attempts. Access is locked for 15 minutes.');
      } else {
        setError(err.message || 'Admin login failed. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      style={{ background: INK, color: PAPER }}
      className="min-h-screen flex items-center justify-center px-4 py-10"
    >
      <section className="w-full max-w-md">
        <div className="mb-7 text-center">
          <div
            style={{ background: BRASS, color: INK }}
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-sm text-sm font-bold shadow-lg"
          >
            HR
          </div>
          <h1 style={{ fontFamily: 'Georgia, serif' }} className="text-2xl font-bold">
            Hostel Registry
          </h1>
          <p style={{ color: '#D8CCA9' }} className="mt-1 text-xs font-semibold uppercase tracking-[0.14em]">
            Admin Portal
          </p>
        </div>

        <div
          style={{ background: PAPER, border: `1px solid ${LINE}`, color: INK }}
          className="rounded-sm p-6 shadow-2xl"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 style={{ fontFamily: 'Georgia, serif' }} className="flex items-center gap-2 text-xl font-bold">
                <KeyRound size={19} style={{ color: BRASS }} /> Admin Authentication
              </h2>
              <p style={{ color: BRASS_DIM }} className="mt-1 text-xs">
                Only authorized hostel admins and staff can access this portal.
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemoAdmin}
              className="rounded-sm border px-3 py-2 text-xs font-bold transition hover:bg-black/5"
              style={{ borderColor: LINE, color: BRASS_DIM }}
            >
              Use demo
            </button>
          </div>

          <div
            className="mb-4 flex items-center gap-2 rounded-sm border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em]"
            style={{ borderColor: LINE, color: BRASS_DIM }}
          >
            <ShieldCheck size={14} style={{ color: BRASS }} />
            Admin-only secure access
          </div>

          {sessionExpiredReason && <AlertBox tone="amber" text={sessionExpiredReason} />}
          {failedAttempts >= 3 && !isLockedOut && <AlertBox tone="amber" text={`${failedAttempts} consecutive failed login attempts.`} />}
          {error && <AlertBox tone="red" text={error} />}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="admin-email" className="mb-1 block text-xs font-semibold">
                Admin Email
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-2.5 top-2.5" style={{ color: BRASS_DIM }} />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  inputMode="email"
                  className="ledger-input w-full rounded-sm py-2 pl-9 pr-3 text-sm"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                  placeholder="admin@hostel.com"
                  disabled={submitting || isLockedOut}
                  aria-invalid={Boolean(touched.email && emailError)}
                />
              </div>
              {touched.email && emailError && <p className="mt-1 text-xs" style={{ color: STAMP_RED }}>{emailError}</p>}
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-xs font-semibold">
                Password
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-2.5 top-2.5" style={{ color: BRASS_DIM }} />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="ledger-input w-full rounded-sm py-2 pl-9 pr-10 text-sm"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  placeholder="Enter admin password"
                  disabled={submitting || isLockedOut}
                  aria-invalid={Boolean(touched.password && passwordError)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2.5 top-2.5 transition hover:opacity-70"
                  style={{ color: BRASS_DIM }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {touched.password && passwordError && <p className="mt-1 text-xs" style={{ color: STAMP_RED }}>{passwordError}</p>}
            </div>

            <CaptchaField onChange={setCaptcha} resetKey={captchaResetKey} theme="dark" />

            <BrassButton
              type="submit"
              disabled={submitting || isLockedOut || !captcha}
              className="w-full justify-center py-2.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={17} /> Authenticating
                </>
              ) : isLockedOut ? (
                <>
                  <Lock size={17} /> Temporarily Locked
                </>
              ) : (
                <>
                  <LogIn size={17} /> Enter Admin Portal
                </>
              )}
            </BrassButton>
          </form>
        </div>
      </section>
    </main>
  );
};

function AlertBox({ tone, text }: { tone: 'amber' | 'red'; text: string }) {
  const isRed = tone === 'red';
  return (
    <div
      className="mb-4 flex items-start gap-2 rounded-sm border px-3 py-2 text-xs"
      style={{
        borderColor: isRed ? STAMP_RED : BRASS,
        background: isRed ? '#FDF2F2' : '#FFFBEB',
        color: isRed ? STAMP_RED : '#92400E',
      }}
    >
      <AlertCircle size={15} className="mt-0.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
