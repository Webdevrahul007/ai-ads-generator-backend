import React from 'react';

interface ProfilePersonalFormProps {
  fullName: string;
  email: string;
  company: string;
  role: string;
  defaultLanguage: string;
  timezone: string;
  saveStatus: 'All changes synced' | 'Profile saved';
  onFullNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onCompanyChange: (value: string) => void;
  onRoleChange: (value: string) => void;
  onDefaultLanguageChange: (value: string) => void;
  onTimezoneChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function ProfilePersonalForm({
  fullName,
  email,
  company,
  role,
  defaultLanguage,
  timezone,
  saveStatus,
  onFullNameChange,
  onEmailChange,
  onCompanyChange,
  onRoleChange,
  onDefaultLanguageChange,
  onTimezoneChange,
  onSubmit,
}: ProfilePersonalFormProps) {
  return (
    <section className="xl:col-span-7 rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-5">
      <div>
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Personal Information
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
          Update your name, contact details, and studio workspace defaults.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-name" className="font-body text-label-md text-light-on-surface">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="profile-email"
              className="font-body text-label-md text-light-on-surface"
            >
              Work Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="profile-company"
              className="font-body text-label-md text-light-on-surface"
            >
              Company / Workspace
            </label>
            <input
              id="profile-company"
              type="text"
              value={company}
              onChange={(e) => onCompanyChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-role" className="font-body text-label-md text-light-on-surface">
              Role
            </label>
            <input
              id="profile-role"
              type="text"
              value={role}
              onChange={(e) => onRoleChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-lang" className="font-body text-label-md text-light-on-surface">
              Default Language
            </label>
            <select
              id="profile-lang"
              value={defaultLanguage}
              onChange={(e) => onDefaultLanguageChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="sv-SE">Swedish</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-tz" className="font-body text-label-md text-light-on-surface">
              Timezone
            </label>
            <select
              id="profile-tz"
              value={timezone}
              onChange={(e) => onTimezoneChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="Europe/Stockholm">Europe/Stockholm (CET)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-3">
          <span
            id="profile-save-status"
            className={`font-body text-label-sm ${
              saveStatus === 'Profile saved' ? 'text-success' : 'text-light-on-surface-variant'
            }`}
          >
            {saveStatus}
          </span>
          <button
            id="save-profile-btn"
            type="submit"
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Save Profile
          </button>
        </div>
      </form>
    </section>
  );
}
