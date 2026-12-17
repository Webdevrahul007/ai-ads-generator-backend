import React, { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { AdCrexLogo, AuthSsoButtons } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { validateRegistrationInput } from '../utils';
import { RegisterShowcasePanel } from './Auth/sections/RegisterShowcasePanel';

export function RegisterPage() {
  const navigate = useNavigate();
  const { updateUserProfile, setLegalModal, showToast } = useAdCrexStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateRegistrationInput({
      fullName,
      email,
      password,
      acceptedTerms,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    updateUserProfile({
      fullName: fullName.trim(),
      email: email.trim(),
      company: workspaceName.trim() || 'AdCrex Studio',
    });
    showToast('Account created — 50 free trial credits added!');
    navigate({ to: '/brand-creation' });
  };

  const handleSso = (provider: 'Google' | 'Apple') => {
    showToast(`Continuing registration with ${provider} — 50 free credits unlocked`);
    navigate({ to: '/brand-creation' });
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 overflow-x-clip">
      {/* Left Column: Registration Form */}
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
            <span className="rounded-full bg-pastel-mint px-3 py-1 font-body text-label-sm text-success whitespace-nowrap shrink-0">
              50 Free Credits
            </span>
          </header>

          {/* Title */}
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Create your account
            </h1>
            <p className="mt-1.5 font-body text-body-md text-light-on-surface-variant text-pretty">
              Start generating AI UGC, image, and video ads in minutes.
            </p>
          </div>

          {/* SSO Alternatives */}
          <AuthSsoButtons onProviderClick={handleSso} />

          {/* Divider */}
          <div className="flex items-center gap-3">
            <span className="flex-1 h-px bg-light-outline-variant" />
            <span className="font-body text-label-sm text-light-on-surface-variant">
              or sign up with email
            </span>
            <span className="flex-1 h-px bg-light-outline-variant" />
          </div>

          {/* Email Sign-up Form */}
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
                Full Name
              </span>
              <input
                id="register-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Hanna Lindholm"
                className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Work Email
              </span>
              <input
                id="register-email"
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

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Brand URL / Brand Name
              </span>
              <input
                id="register-workspace"
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="https://velonord.com or Velo Nord"
                className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="register-password"
                className="font-body text-label-sm text-light-on-surface-variant"
              >
                Password
              </label>
              <div className="flex items-center rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 focus-within:border-light-primary">
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="At least 8 characters"
                  className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
                />
                <button
                  id="toggle-pw-btn"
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

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                id="register-terms"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (errorMessage) setErrorMessage(null);
                }}
                className="mt-0.5 w-4 h-4 rounded border-light-outline accent-light-primary focus:ring-0"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="text-light-on-surface underline hover:opacity-80"
                >
                  Terms of Service
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="text-light-on-surface underline hover:opacity-80"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>

            <button
              id="register-submit-btn"
              type="submit"
              className="mt-1 w-full rounded-full bg-light-primary text-light-on-primary py-3 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5"
            >
              Create Account
            </button>
          </form>

          <p className="text-center font-body text-body-sm text-light-on-surface-variant">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-light-on-surface underline">
              Sign in
            </Link>
          </p>
        </div>

        <footer className="w-full max-w-[440px] mx-auto pt-4 border-t border-light-outline-variant flex items-center justify-between text-label-sm font-body text-light-on-surface-variant">
          <span>No credit card required</span>
          <span>SOC 2 &amp; GDPR ready</span>
        </footer>
      </main>

      <RegisterShowcasePanel />
    </div>
  );
}
