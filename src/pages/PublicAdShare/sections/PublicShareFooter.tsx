import { Link } from '@tanstack/react-router';

export function PublicShareFooter() {
  return (
    <footer className="border-t border-light-outline-variant bg-light-surface-card">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-12 py-5 flex flex-wrap items-center justify-between gap-4">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Generated with AdCrex · Public campaign preview link
        </p>
        <nav aria-label="Public share footer navigation" className="flex flex-wrap items-center gap-6">
          <Link
            to="/"
            className="font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface whitespace-nowrap shrink-0"
          >
            About AdCrex
          </Link>
          <Link
            to="/pricing"
            className="font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface whitespace-nowrap shrink-0"
          >
            Pricing
          </Link>
          <Link
            to="/login"
            className="font-body text-label-md text-light-on-surface hover:text-accent whitespace-nowrap shrink-0"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </footer>
  );
}
