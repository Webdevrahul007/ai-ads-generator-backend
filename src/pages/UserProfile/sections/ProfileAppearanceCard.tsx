import { Check, Monitor, Moon, Sun } from 'lucide-react';
import type { ResolvedTheme, ThemePreference } from '../../../types';

const APPEARANCE_OPTIONS: ReadonlyArray<{
  id: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Sun;
}> = [
  { id: 'light', label: 'Light', description: 'Warm ivory canvas', Icon: Sun },
  { id: 'dark', label: 'Dark', description: 'AdCrex charcoal', Icon: Moon },
  { id: 'system', label: 'System', description: 'Match device', Icon: Monitor },
];

interface ProfileAppearanceCardProps {
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemPrefersDark: boolean;
  onSelectTheme: (pref: ThemePreference, label: string) => void;
}

export function ProfileAppearanceCard({
  themePreference,
  resolvedTheme,
  systemPrefersDark,
  onSelectTheme,
}: ProfileAppearanceCardProps) {
  return (
    <section
      id="appearance-card"
      className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-sm text-light-on-surface">Appearance</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Choose your studio theme or sync automatically with your device.
          </p>
        </div>
        <span
          id="appearance-active-badge"
          className="rounded-full bg-pastel-yellow px-2.5 py-0.5 font-body text-label-sm text-light-on-surface dark:text-[#FBBF24] whitespace-nowrap shrink-0"
        >
          {themePreference === 'system'
            ? `System · ${resolvedTheme === 'dark' ? 'Dark' : 'Light'}`
            : themePreference === 'dark'
              ? 'Dark'
              : 'Light'}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Theme preference"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        {APPEARANCE_OPTIONS.map((option) => {
          const isSelected = themePreference === option.id;
          const Icon = option.Icon;
          return (
            <button
              key={option.id}
              id={`theme-option-${option.id}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                const label =
                  option.id === 'system'
                    ? `System (${systemPrefersDark ? 'Dark' : 'Light'})`
                    : option.label;
                onSelectTheme(option.id, label);
              }}
              className={`group rounded-lg border p-2.5 text-left flex flex-col gap-2.5 transition-all duration-state-change ${
                isSelected
                  ? 'border-light-primary bg-light-surface-container/70 ring-1 ring-light-primary'
                  : 'border-light-outline-variant bg-light-surface hover:border-light-outline hover:bg-light-surface-container/40'
              }`}
            >
              {/* Mini Theme Surface Preview */}
              <div className="relative h-14 w-full rounded-sm overflow-hidden border border-light-outline-variant/80">
                {option.id === 'light' && (
                  <div className="w-full h-full bg-[#FAF8F4] p-2 flex gap-1.5">
                    <div className="w-5 h-full rounded-[4px] bg-[#FFFFFF] border border-[#E2DDD4] flex flex-col gap-1 p-1">
                      <span className="h-1 w-full rounded-full bg-[#EB6308]" />
                      <span className="h-1 w-2/3 rounded-full bg-[#E2DDD4]" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="h-5 rounded-[4px] bg-[#FFFFFF] border border-[#E2DDD4] p-1 flex items-center justify-between">
                        <span className="h-1.5 w-6 rounded-full bg-[#141414]" />
                        <span className="h-2 w-4 rounded-full bg-[#FFE27A]" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="h-1.5 w-7 rounded-full bg-[#E2DDD4]" />
                        <span className="h-2.5 w-6 rounded-full bg-[#141414]" />
                      </div>
                    </div>
                  </div>
                )}

                {option.id === 'dark' && (
                  <div className="w-full h-full bg-[#131314] p-2 flex gap-1.5">
                    <div className="w-5 h-full rounded-[4px] bg-[#19191B] border border-[#34363C] flex flex-col gap-1 p-1">
                      <span className="h-1 w-full rounded-full bg-[#FFE27A]" />
                      <span className="h-1 w-2/3 rounded-full bg-[#34363C]" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="h-5 rounded-[4px] bg-[#19191B] border border-[#34363C] p-1 flex items-center justify-between">
                        <span className="h-1.5 w-6 rounded-full bg-[#F2F2F4]" />
                        <span className="h-2 w-4 rounded-full bg-[#2A2C32] border border-[#FFE27A]/50" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="h-1.5 w-7 rounded-full bg-[#282A2E]" />
                        <span className="h-2.5 w-6 rounded-full bg-[#FFE27A]" />
                      </div>
                    </div>
                  </div>
                )}

                {option.id === 'system' && (
                  <div className="w-full h-full grid grid-cols-2">
                    <div className="bg-[#FAF8F4] p-1.5 flex flex-col justify-between border-r border-[#E2DDD4]">
                      <div className="h-4 rounded-[3px] bg-[#FFFFFF] border border-[#E2DDD4] px-1 flex items-center">
                        <span className="h-1 w-5 rounded-full bg-[#141414]" />
                      </div>
                      <span className="h-2 w-5 rounded-full bg-[#FFE27A]" />
                    </div>
                    <div className="bg-[#131314] p-1.5 flex flex-col justify-between">
                      <div className="h-4 rounded-[3px] bg-[#19191B] border border-[#34363C] px-1 flex items-center">
                        <span className="h-1 w-5 rounded-full bg-[#F2F2F4]" />
                      </div>
                      <span className="h-2 w-5 rounded-full bg-[#FFE27A]" />
                    </div>
                  </div>
                )}
              </div>

              {/* Label + Active Check */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-body text-label-md text-light-on-surface truncate">
                    {option.label}
                  </span>
                </div>
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
