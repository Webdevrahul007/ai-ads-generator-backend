import { Link } from '@tanstack/react-router';
import { ArrowRight, Bell, CheckCircle2, Loader2, Rocket, Sparkles } from 'lucide-react';
import type { GenerationJob } from '../../../types';
import type { GenerationProgressSnapshot, PipelineStepStatus } from '../../../utils';

interface GeneratingProgressCardProps {
  job: GenerationJob;
  adTypeLabel: string;
  returnRoute: string;
  progress: GenerationProgressSnapshot;
  notifyEnabled: boolean;
  onToggleNotify: () => void;
  onOpenReadyDialog: () => void;
}

interface StepItemConfig {
  label: string;
  status: PipelineStepStatus;
  activeText: string;
}

export function GeneratingProgressCard({
  job,
  adTypeLabel,
  returnRoute,
  progress,
  notifyEnabled,
  onToggleNotify,
  onOpenReadyDialog,
}: GeneratingProgressCardProps) {
  const { isComplete, percent, activeStepCopy, remainingLabel, stepStatuses } = progress;

  const steps: readonly StepItemConfig[] = [
    {
      label: 'Brief & Brand Kit',
      status: stepStatuses[0],
      activeText: `${Math.min(99, percent)}%`,
    },
    {
      label: job.source === 'image' ? 'Layout & Copy Plan' : 'Hook & Scene Plan',
      status: stepStatuses[1],
      activeText: `${Math.min(99, percent)}%`,
    },
    {
      label: 'Render Variations',
      status: stepStatuses[2],
      activeText: `${Math.min(99, percent)}%`,
    },
    {
      label: job.source === 'image' ? 'Brand Polish & Export' : 'Captions & Export',
      status: stepStatuses[3],
      activeText: `${Math.min(99, percent)}%`,
    },
  ];

  return (
    <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span
            className={`self-start inline-flex items-center gap-2 rounded-full px-3 py-1 font-body text-label-sm ${
              isComplete
                ? 'bg-pastel-mint text-success'
                : 'bg-pastel-yellow text-light-on-surface'
            }`}
          >
            {isComplete ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            )}
            <span>{isComplete ? 'Generation Complete' : 'Rendering 4 variations'}</span>
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            {isComplete
              ? `Your ${job.brand} ${adTypeLabel} ads are ready`
              : `Crafting your ${job.brand} ${adTypeLabel} ads`}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {job.modeLabel} · {job.ratio} · {job.modelOrVoice} · Brand Kit applied
          </p>
        </div>
        <div className="flex flex-col items-start md:items-end gap-1 rounded-lg bg-light-surface-container px-4 py-3 shrink-0">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            {isComplete ? 'Render status' : 'Estimated time'}
          </span>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {remainingLabel}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 font-body text-label-md">
          <span className="text-light-on-surface">{activeStepCopy}</span>
          <span className="text-light-on-surface tabular-nums shrink-0">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Ad generation progress"
          className="h-3 rounded-full bg-light-surface-container overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ease-out ${
              isComplete ? 'bg-success' : 'bg-light-primary'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* 4-Step Pipeline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {steps.map((step) => {
          if (step.status === 'done') {
            return (
              <div
                key={step.label}
                className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center gap-3"
              >
                <span className="w-8 h-8 rounded-full bg-pastel-mint text-success flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <span className="block font-body text-label-md text-light-on-surface">
                    {step.label}
                  </span>
                  <span className="block font-body text-label-sm text-success">Done</span>
                </div>
              </div>
            );
          }

          if (step.status === 'active') {
            return (
              <div
                key={step.label}
                className="rounded-lg bg-pastel-yellow/35 border border-light-primary p-4 flex items-center gap-3"
              >
                <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                </span>
                <div>
                  <span className="block font-body text-label-md text-light-on-surface">
                    {step.label}
                  </span>
                  <span className="block font-body text-label-sm text-light-on-surface tabular-nums">
                    {step.activeText}
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div
              key={step.label}
              className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center gap-3"
            >
              <span className="w-8 h-8 rounded-full bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-body text-label-md text-light-on-surface-variant">
                  {step.label}
                </span>
                <span className="block font-body text-label-sm text-light-outline">Queued</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-light-outline-variant">
        {isComplete ? (
          <button
            id="open-ready-dialog-btn"
            type="button"
            onClick={onOpenReadyDialog}
            className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-body text-label-md hover:-translate-y-0.5 transition-transform"
          >
            <Rocket className="w-4 h-4" aria-hidden="true" />
            <span>Review &amp; Publish Ad</span>
          </button>
        ) : (
          <button
            id="notify-btn"
            type="button"
            aria-pressed={notifyEnabled}
            onClick={onToggleNotify}
            className={`inline-flex items-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface transition-colors ${
              notifyEnabled
                ? 'bg-pastel-blue/60'
                : 'bg-light-surface-container hover:bg-pastel-blue/40'
            }`}
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            <span>{notifyEnabled ? 'Notifying when ready' : 'Notify me when ready'}</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {job.source === 'video' && (
            <Link
              id="view-video-deck-link"
              to="/ai-video-ads"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-body text-label-md transition-all ${
                isComplete
                  ? 'bg-light-surface-card border border-light-outline-variant text-light-on-surface hover:bg-pastel-yellow'
                  : 'bg-light-primary text-light-on-primary hover:-translate-y-0.5'
              }`}
            >
              <span>View Video Deck</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
          {job.source === 'image' && (
            <Link
              id="view-image-deck-link"
              to="/ai-image-ads"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-body text-label-md transition-all ${
                isComplete
                  ? 'bg-light-surface-card border border-light-outline-variant text-light-on-surface hover:bg-pastel-yellow'
                  : 'bg-light-primary text-light-on-primary hover:-translate-y-0.5'
              }`}
            >
              <span>View Image Deck</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
          {job.source === 'ugc' && (
            <Link
              id="view-ugc-deck-link"
              to="/ugc-ads"
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-body text-label-md transition-all ${
                isComplete
                  ? 'bg-light-surface-card border border-light-outline-variant text-light-on-surface hover:bg-pastel-yellow'
                  : 'bg-light-primary text-light-on-primary hover:-translate-y-0.5'
              }`}
            >
              <span>View UGC Deck</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            id="cancel-generation-link"
            to={returnRoute}
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            {isComplete ? 'Back to studio' : 'Cancel generation'}
          </Link>
        </div>
      </div>
    </section>
  );
}
