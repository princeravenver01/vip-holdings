import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import './RegisterPage.css';
import LoginLoadingScreen from '../components/LoginLoadingScreen';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { LanguageToggle, useI18n } from '../i18n/I18nContext';

const LOGIN_SLIDES = [
  {
    title: 'Welcome Back to VIP Holdings',
    subtitle:
      'Access your active packages, daily rate accruals, and referral rewards from one unified dashboard.',
    image: '/auth-slide-3.jpg',
  },
  {
    title: 'Role-Based Workspace Routing',
    subtitle:
      'Automatic secure routing for Members, Operations Admins, and Super Administrators.',
    image: '/auth-slide-2.jpg',
  },
  {
    title: 'Protected Every Step of the Way',
    subtitle:
      'Bcrypt credential security, email OTP verification, and MySQL-backed account integrity.',
    image: '/auth-slide-3.jpg',
  },
];

const ROLE_REDIRECT = {
  super_admin: '/super-admin',
  admin: '/admin',
  user: '/user',
};

export default function LoginPage() {
  const { t } = useI18n();
  const [slideIndex, setSlideIndex] = useState(0);
  const [view, setView] = useState('login'); // 'login' | 'forgot' | 'reset'

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Forgot / Reset password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [requires2fa, setRequires2fa] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % LOGIN_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const handleGoogleLogin = async (credential) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, totpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requires2fa) setRequires2fa(true);
        setErrorMsg(data.message || 'Unable to sign in with Google.');
        return;
      }
      if (data.status === 'needs_onboarding') {
        setErrorMsg('No VIP Holdings account found for this Google email. Please sign up on the registration page first.');
        return;
      }
      localStorage.setItem('vaultx_user', JSON.stringify(data.user));
      setRedirecting(true);
      setTimeout(() => {
        window.location.href = ROLE_REDIRECT[data.user.role] || '/user';
      }, 3000);
    } catch {
      setErrorMsg('Network error while signing in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, rememberMe, totpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requires2fa) {
          setRequires2fa(true);
        }
        setErrorMsg(data.message || 'Invalid credentials.');
        return;
      }

      localStorage.setItem('vaultx_user', JSON.stringify(data.user));
      setRedirecting(true);
      setTimeout(() => {
        window.location.href = ROLE_REDIRECT[data.user.role] || '/user';
      }, 3000);
    } catch {
      setErrorMsg('Network error. Please make sure the server is running.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Unable to send reset code.');
        return;
      }
      setView('reset');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail,
          otp: resetOtp,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Unable to reset password.');
        return;
      }

      setSuccessMsg(data.message || 'Password updated. You can now sign in.');
      setIdentifier(resetEmail);
      setPassword('');
      setView('login');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const currentSlide = LOGIN_SLIDES[slideIndex];
  const resetPasswordsMatch =
    confirmNewPassword.length > 0 && newPassword.length > 0 && newPassword === confirmNewPassword;

  if (redirecting) {
    return <LoginLoadingScreen />;
  }

  return (
    <main className="vx-auth-viewport">
      <section className="vx-auth-shell" aria-label="VIP Holdings Sign In">
        {/* Left Showcase Panel */}
        <aside
          className="vx-showcase"
          style={{ position: 'relative', overflow: 'hidden' }}
        >
          {LOGIN_SLIDES.map((s, idx) => (
            <div
              key={s.image}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage: `linear-gradient(180deg, rgba(7, 11, 18, 0.68) 0%, rgba(7, 11, 18, 0.34) 45%, rgba(7, 11, 18, 0.92) 100%), url("${s.image}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                opacity: idx === slideIndex ? 1 : 0,
                transform: idx === slideIndex ? 'scale(1)' : 'scale(1.05)',
                transition: 'opacity 0.9s ease-in-out, transform 5.5s ease-out',
                pointerEvents: 'none',
                zIndex: 0,
              }}
            />
          ))}
          <div className="vx-showcase-top" style={{ position: 'relative', zIndex: 1 }}>
            <a href="/" className="vx-brand" aria-label="VIP Holdings Home">
              <img
                src="/logo_W.png"
                alt="VIP Holdings"
                style={{ height: 56, width: 'auto', objectFit: 'contain', display: 'block', margin: '-10px 0' }}
              />
            </a>

            <a href="/register" className="vx-back-pill">
              {t('auth.createAccountLink')} <ArrowRight size={14} />
            </a>
          </div>

          <div className="vx-showcase-center" />

          <div className="vx-showcase-bottom" style={{ position: 'relative', zIndex: 1 }}>
            <h2 className="vx-slide-title">
              {t(
                slideIndex === 0
                  ? 'auth.welcomeBackTitle'
                  : slideIndex === 1
                    ? 'auth.roleRoutingTitle'
                    : 'auth.protectedTitle',
                currentSlide.title
              )}
            </h2>
            <p className="vx-slide-subtitle">
              {t(
                slideIndex === 0
                  ? 'auth.welcomeBackSub'
                  : slideIndex === 1
                    ? 'auth.roleRoutingSub'
                    : 'auth.protectedSub',
                currentSlide.subtitle
              )}
            </p>
            <div className="vx-slide-bars" role="tablist" aria-label="Login highlights">
              {LOGIN_SLIDES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  className={`vx-slide-bar ${idx === slideIndex ? 'is-active' : ''}`}
                  onClick={() => setSlideIndex(idx)}
                />
              ))}
            </div>
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="vx-form-panel">
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
            <LanguageToggle />
          </div>
          {view === 'login' && (
            <>
              <div className="vx-form-header">
                <div className="vx-badge" style={{ marginBottom: 12 }}>
                  <ShieldCheck size={13} /> VIP Holdings
                </div>
                <h1 className="vx-form-title">{t('auth.signInHeading')}</h1>
                <p className="vx-form-sub">
                  {t('auth.noAccount')}{' '}
                  <a href="/register" className="vx-link-gold">
                    {t('auth.createAccountLink')}
                  </a>
                </p>
              </div>

              <form className="vx-form" onSubmit={handleLogin}>
                {successMsg && (
                  <div className="vx-alert is-success" role="status">
                    <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="vx-field">
                  <label className="vx-label" htmlFor="identifier">
                    {t('auth.emailOrUsername')}
                  </label>
                  <div className="vx-input-wrap">
                    <span className="vx-input-icon">
                      <User size={16} />
                    </span>
                    <input
                      id="identifier"
                      type="text"
                      className="vx-input"
                      placeholder={t('auth.emailOrUsernamePlaceholder')}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      autoComplete="username"
                      required
                    />
                  </div>
                </div>

                <div className="vx-field">
                  <label className="vx-label" htmlFor="loginPassword">
                    {t('auth.password')}
                  </label>
                  <div className="vx-input-wrap">
                    <span className="vx-input-icon">
                      <Lock size={16} />
                    </span>
                    <input
                      id="loginPassword"
                      type={showPassword ? 'text' : 'password'}
                      className="vx-input has-toggle"
                      placeholder={t('auth.passwordPlaceholder')}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="vx-eye-btn"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                {requires2fa && (
                  <div className="vx-field">
                    <label className="vx-label" htmlFor="totpCode">
                      Google Authenticator 2FA Code
                    </label>
                    <input
                      id="totpCode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="vx-input no-icon"
                      placeholder="Enter 6-digit authenticator code"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <label className="vx-terms" style={{ marginTop: 0 }}>
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>{t('auth.rememberMe')}</span>
                  </label>

                  <button
                    type="button"
                    className="vx-link-gold"
                    onClick={() => {
                      setView('forgot');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      fontSize: '0.83rem',
                    }}
                  >
                    {t('auth.forgotPassword')}
                  </button>
                </div>

                {errorMsg && (
                  <div className="vx-alert is-error" role="alert">
                    <XCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button type="submit" className="vx-btn-primary" disabled={submitting}>
                  {submitting ? t('auth.signingIn') : t('auth.signInBtn')}
                  {!submitting && <ArrowRight size={17} />}
                </button>

                <div style={{ marginTop: 10 }}>
                  <GoogleAuthButton
                    text="signin_with"
                    onCredential={handleGoogleLogin}
                    onError={setErrorMsg}
                  />
                </div>

                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: '1px solid var(--vx-border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    fontSize: '0.74rem',
                    color: 'var(--vx-text-muted)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Lock size={12} color="var(--vx-gold)" /> 256-Bit TLS Encrypted
                  </span>
                  <span>Google 2FA &amp; Email OTP Protected</span>
                </div>
              </form>
            </>
          )}

          {view === 'forgot' && (
            <>
              <div className="vx-form-header">
                <div className="vx-badge" style={{ marginBottom: 10 }}>
                  <KeyRound size={13} /> Password Recovery
                </div>
                <h1 className="vx-form-title">
                  Reset <span>password</span>
                </h1>
                <p className="vx-form-sub">
                  Enter your registered email address and we&apos;ll send a 6-digit recovery code.
                </p>
              </div>

              <form className="vx-form" onSubmit={handleForgotSubmit}>
                <div className="vx-field">
                  <label className="vx-label" htmlFor="resetEmail">
                    Email Address
                  </label>
                  <div className="vx-input-wrap">
                    <span className="vx-input-icon">
                      <Mail size={16} />
                    </span>
                    <input
                      id="resetEmail"
                      type="email"
                      className="vx-input"
                      placeholder="you@vip-holdings.com"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="vx-alert is-error" role="alert">
                    <XCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button type="submit" className="vx-btn-primary" disabled={submitting}>
                  {submitting ? 'Sending code...' : 'Send Recovery Code'}
                  {!submitting && <ArrowRight size={17} />}
                </button>

                <button
                  type="button"
                  className="vx-btn-ghost"
                  onClick={() => {
                    setView('login');
                    setErrorMsg('');
                  }}
                >
                  <ArrowLeft size={15} /> Back to Sign In
                </button>
              </form>
            </>
          )}

          {view === 'reset' && (
            <>
              <div className="vx-form-header">
                <h1 className="vx-form-title">
                  Set new <span>password</span>
                </h1>
                <p className="vx-form-sub">
                  Enter the 6-digit code sent to <strong style={{ color: '#f8fafc' }}>{resetEmail}</strong>.
                </p>
              </div>

              <form className="vx-form" onSubmit={handleResetSubmit}>
                <div className="vx-alert is-info">
                  <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    Check your email inbox (or spam folder) for the 6-digit recovery code.
                  </span>
                </div>

                <div className="vx-field">
                  <label className="vx-label" htmlFor="resetOtp">
                    6-Digit OTP Code
                  </label>
                  <input
                    id="resetOtp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="vx-input no-icon"
                    placeholder="Enter 6-digit code"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                </div>

                <div className="vx-grid-2">
                  <div className="vx-field">
                    <label className="vx-label" htmlFor="newPassword">
                      New Password
                    </label>
                    <input
                      id="newPassword"
                      type="password"
                      className="vx-input no-icon"
                      placeholder="Min 8 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="vx-field">
                    <label className="vx-label" htmlFor="confirmNewPassword">
                      Confirm Password
                    </label>
                    <input
                      id="confirmNewPassword"
                      type="password"
                      className={`vx-input no-icon ${
                        confirmNewPassword
                          ? resetPasswordsMatch
                            ? 'is-valid'
                            : 'is-invalid'
                          : ''
                      }`}
                      placeholder="Confirm password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="vx-alert is-error" role="alert">
                    <XCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button type="submit" className="vx-btn-primary" disabled={submitting}>
                  {submitting ? 'Updating...' : 'Update Password'}
                  {!submitting && <CheckCircle2 size={17} />}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
