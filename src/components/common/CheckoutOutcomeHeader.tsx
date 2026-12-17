import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { AdCrexLogo } from './AdCrexLogo';

interface CheckoutOutcomeHeaderProps {
  secondaryLinkLabel: string;
}

export function CheckoutOutcomeHeader({ secondaryLinkLabel }: CheckoutOutcomeHeaderProps) {
  return (
    <header className="bg-light-surface border-b border-light-outline-variant px-4 sm:px-6 lg:px-10 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
      <Link to="/" className="flex items-center shrink-0">
        <AdCrexLogo
          alt="AdCrex — Your Ultimate Ad Creation Hub"
          className="h-7 sm:h-8 w-auto object-contain"
        />
      </Link>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Link
          to="/pricing"
          className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-card border border-light-outline-variant px-3 sm:px-4 py-1.5 sm:py-2 font-body text-label-sm sm:text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          <span>Back to Pricing &amp; Plans</span>
        </Link>

        <Link
          to="/manage-plan"
          className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3 sm:px-4 py-1.5 sm:py-2 font-body text-label-sm sm:text-label-md text-light-on-surface hover:bg-pastel-yellow transition-colors whitespace-nowrap shrink-0"
        >
          <span>{secondaryLinkLabel}</span>
        </Link>
      </div>
    </header>
  );
}
