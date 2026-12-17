import React, { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { AdCrexLogo, AuthSsoButtons } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { countConnectedAccounts, validateLoginInput } from '../utils';
import { ForgotPasswordModal } from './Auth/sections/ForgotPasswordModal';
import { LoginShowcasePanel } from './Auth/sections/LoginShowcasePanel';

export function LoginPage() {
  const navigate = useNavigate();
  const {
    brandKits,
    subscription,
    socialAccounts,
    userProfile,
    updateUserProfile,
    showToast,
  } = useAdCrexStore();

  const [email, setEmail] = useState(userProfile.email || 'hanna@velonord.com');
  const [password, setPassword] = useState('velonord2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState(userProfile.email || 'hanna@velonord.com');

  const connectedChannels = countConnectedAccounts(socialAccounts);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateLoginInput({ email, password });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }
    setErrorMessage(null);
    updateUserProfile({ email: email.trim() });
    showToast(
      rememberMe
        ? 'Signed in to AdCrex workspace (session kept for 30 days)'
        : 'Signed in to AdCrex workspace',
    );
    navigate({ to: '/' });
  };

  const handleSso = (provider: 'Google' | 'Apple') => {
    showToast(`Signed in with ${provider}`);
    navigate({ to: '/' });
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !resetEmail.includes('@')) return;
    setResetModalOpen(false);
    showToast(`Password reset link sent to ${resetEmail.trim()}`);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
      {/* Left Column: Sign In Form */}
      <main className="lg:col-span-6 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-8">
        <div className="w-full max-w-[440px] mx-auto flex flex-col gap-6">
          {/* Brand Header */}
          <header className="flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center shrink-0">
              <AdCrexLogo
                alt="AdCrex — Your Ultimate Ad Creation Hub"
                className="h-8 w-auto object-contain"
              />
            </Link>
            <span className="rounded-full bg-pastel-yellow px-3 py-1 font-body text-label-sm text-light-on-surface whitespace-nowrap shrink-0">
              Welcome back
            </span>
          </header>

          {/* Title */}
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Sign in to AdCrex
            </h1>
            <p className="mt-1.5 font-body text-body-md text-light-on-surface-variant text-pretty">
              Pick up right where you left off with your Brand Kits and ad campaigns.
            </p>
          </div>

          {/* SSO Alternatives */}
          <AuthSsoButtons onProviderClick={handleSso} />

          {/* Divider */}
          <div className="flex items-center gap-3">
            <span className="flex-1 h-px bg-light-outline-variant" />
            <span className="font-body text-label-sm text-light-on-surface-variant">
              or sign in with email
            </span>
            <span className="flex-1 h-px bg-light-outline-variant" />
          </div>

          {/* Email Sign-In Form */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg bg-pastel-pink/50 border border-light-outline-variant px-4 py-2.5 font-body text-body-sm text-light-on-surface"
              >
                {errorMessage}
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Work Email
              </span>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="hanna@velonord.com"
                className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="font-body text-label-sm text-light-on-surface-variant"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetModalOpen(true);
                  }}
                  className="font-body text-label-sm text-light-on-surface underline hover:opacity-80 transition-opacity"
                >
                  Forgot password?
                </button>
              </div>
              <div className="flex items-center rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 focus-within:border-light-primary">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter your password"
                  className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
                />
                <button
                  id="toggle-login-pw-btn"
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-light-on-surface-variant hover:text-light-on-surface ml-2 shrink-0"
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-light-outline accent-light-primary focus:ring-0"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Keep me signed in for 30 days
              </span>
            </label>

            <button
              id="login-submit-btn"
              type="submit"
              className="mt-1 w-full rounded-full bg-light-primary text-light-on-primary py-3 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5"
            >
              Sign In
            </button>
          </form>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant">
            New to AdCrex?{' '}
            <Link to="/register" className="font-medium text-light-on-surface underline">
              Create an account
            </Link>
          </p>
        </div>

        <footer className="w-full max-w-[440px] mx-auto pt-4 border-t border-light-outline-variant flex items-center justify-between text-label-sm font-body text-light-on-surface-variant">
          <span>2FA protected</span>
          <span>SOC 2 &amp; GDPR ready</span>
        </footer>
      </main>

      <LoginShowcasePanel
        brandKitsCount={brandKits.length}
        creditsRemaining={subscription.creditsRemaining}
        connectedChannels={connectedChannels}
      />

      <ForgotPasswordModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        resetEmail={resetEmail}
        onResetEmailChange={setResetEmail}
        onSubmit={handleResetSubmit}
      />
    </div>
  );
}
