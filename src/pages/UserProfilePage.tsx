import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { MediaImage } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { calculateCreditUsagePercent } from '../utils';
import { ProfilePersonalForm } from './UserProfile/sections/ProfilePersonalForm';
import { ProfileAppearanceCard } from './UserProfile/sections/ProfileAppearanceCard';
import { ProfileCreditsCard, ProfileSecurityCard } from './UserProfile/sections/ProfileSecurityCard';

export function UserProfilePage() {
  const {
    userProfile,
    updateUserProfile,
    subscription,
    themePreference,
    resolvedTheme,
    systemPrefersDark,
    setThemePreference,
    showToast,
  } = useAdCrexStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(userProfile.fullName);
  const [email, setEmail] = useState(userProfile.email);
  const [company, setCompany] = useState(userProfile.company);
  const [role, setRole] = useState(userProfile.role);
  const [defaultLanguage, setDefaultLanguage] = useState(userProfile.defaultLanguage);
  const [timezone, setTimezone] = useState(userProfile.timezone);
  const [saveStatus, setSaveStatus] = useState<'All changes synced' | 'Profile saved'>(
    'All changes synced',
  );
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const creditPercent = calculateCreditUsagePercent(
    subscription.creditsRemaining,
    subscription.creditsTotal,
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      fullName: fullName.trim() || userProfile.fullName,
      email: email.trim() || userProfile.email,
      company: company.trim() || userProfile.company,
      role: role.trim() || userProfile.role,
      defaultLanguage,
      timezone,
    });
    setSaveStatus('Profile saved');
    showToast('Profile settings saved');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateUserProfile({ avatar: reader.result });
        showToast('Updated profile photo');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1200px] w-full mx-auto flex flex-col gap-6">
      {/* Profile Identity Header Card */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-light-outline-variant bg-light-surface-container shrink-0">
            <MediaImage
              src={userProfile.avatar}
              alt={userProfile.fullName}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface text-balance">
                {userProfile.fullName}
              </h1>
              <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success whitespace-nowrap shrink-0">
                {subscription.planName}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant break-words">
              {userProfile.role} · {userProfile.company} · {userProfile.email}
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="self-start sm:self-auto inline-flex items-center gap-2 rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow/50 transition-colors"
        >
          <Upload className="w-4 h-4" />
          <span>Upload new photo</span>
        </button>
      </section>

      {/* Main Two-Column Settings Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <ProfilePersonalForm
          fullName={fullName}
          email={email}
          company={company}
          role={role}
          defaultLanguage={defaultLanguage}
          timezone={timezone}
          saveStatus={saveStatus}
          onFullNameChange={(v) => {
            setFullName(v);
            setSaveStatus('All changes synced');
          }}
          onEmailChange={(v) => {
            setEmail(v);
            setSaveStatus('All changes synced');
          }}
          onCompanyChange={(v) => {
            setCompany(v);
            setSaveStatus('All changes synced');
          }}
          onRoleChange={(v) => {
            setRole(v);
            setSaveStatus('All changes synced');
          }}
          onDefaultLanguageChange={setDefaultLanguage}
          onTimezoneChange={setTimezone}
          onSubmit={handleSaveProfile}
        />

        <div className="xl:col-span-5 flex flex-col gap-6">
          <ProfileCreditsCard subscription={subscription} creditPercent={creditPercent} />

          <ProfileAppearanceCard
            themePreference={themePreference}
            resolvedTheme={resolvedTheme}
            systemPrefersDark={systemPrefersDark}
            onSelectTheme={(pref, label) => {
              setThemePreference(pref);
              showToast(`Switched appearance to ${label}`);
            }}
          />

          <ProfileSecurityCard
            passwordModalOpen={passwordModalOpen}
            newPassword={newPassword}
            onOpenPasswordModal={() => setPasswordModalOpen(true)}
            onClosePasswordModal={() => setPasswordModalOpen(false)}
            onNewPasswordChange={setNewPassword}
            onUpdatePassword={() => {
              setNewPassword('');
              setPasswordModalOpen(false);
              showToast('Workspace password updated');
            }}
            onSignOutAllDevices={() => showToast('Signed out of 2 other active studio sessions')}
          />
        </div>
      </div>
    </main>
  );
}
