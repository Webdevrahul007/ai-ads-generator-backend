import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';
import { ADS_UPLOAD_STEPS, type AdsUploadStep } from '../../../utils';

interface AdsUploadStepperRailProps {
  currentStep: AdsUploadStep;
  onSelectStep: (step: AdsUploadStep) => void;
  stepHasError: Record<AdsUploadStep, boolean>;
  accountTitle: string;
  accountBrand: string;
  accountStatusLabel: string;
  backTo?: string;
}

export function AdsUploadStepperRail({
  currentStep,
  onSelectStep,
  stepHasError,
  accountTitle,
  accountBrand,
  accountStatusLabel,
  backTo = '/library',
}: AdsUploadStepperRailProps) {
  return (
    <aside className="lg:col-span-3 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-6 lg:sticky lg:top-0 lg:min-h-screen">
      <div className="flex flex-col gap-6">
        {/* Top Brand + Back */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-light-outline-variant">
          <Link to="/" className="flex items-center shrink-0">
            <AdCrexLogo alt="AdCrex" className="h-8 w-auto object-contain" />
          </Link>
          <Link
            id="ads-upload-back-link"
            to={backTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </Link>
        </div>

        {/* 3-Step Navigation */}
        <nav aria-label="Ad upload steps" className="flex flex-col gap-2">
          {ADS_UPLOAD_STEPS.map(({ step, label }) => {
            const isActive = currentStep === step;
            const hasError = stepHasError[step];

            return (
              <button
                key={step}
                type="button"
                data-step={step}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => onSelectStep(step)}
                className={`step-nav-btn w-full flex items-center gap-3 rounded-[16px] px-3.5 py-3 text-left transition-colors ${
                  isActive
                    ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                    : hasError
                      ? 'border border-accent/60 bg-light-surface text-light-on-surface hover:bg-light-surface-container'
                      : 'border border-transparent text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                }`}
              >
                <span
                  className={`step-badge w-7 h-7 rounded-full flex items-center justify-center font-body text-label-sm tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant'
                  }`}
                >
                  {step}
                </span>
                <span className="font-body text-label-md truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Ad Account Status Footer */}
      <div className="rounded-[18px] bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Connected Account
          </span>
          <span className="rounded-full bg-pastel-mint px-2 py-0.5 font-body text-label-sm text-success">
            {accountStatusLabel}
          </span>
        </div>
        <div className="font-headline text-label-lg text-light-on-surface tabular-nums">
          {accountTitle}
        </div>
        <div className="font-body text-label-sm text-light-on-surface-variant truncate">
          {accountBrand}
        </div>
      </div>
    </aside>
  );
}
