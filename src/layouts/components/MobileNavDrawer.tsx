import { useEffect } from 'react';
import { Link } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Globe, LayoutGrid, Sparkles, Store, X } from 'lucide-react';
import { AdCrexLogo } from '../../components/common';
import {
  ACCOUNT_NAV_ITEMS,
  CREATION_NAV_ITEMS,
  getBrandSpaceNavItems,
} from './navConfig';

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
  libraryCount: number;
  isNavActive: (to: string) => boolean;
  shopifyDomain: string | null;
  onOpenShopifyModal: () => void;
  onCreateFirstAd: () => void;
  onOpenLegal: (type: 'privacy' | 'terms') => void;
  language: string;
  onToggleLanguage: () => void;
}

function mobileNavRowClass(active: boolean): string {
  return active
    ? 'flex items-center justify-between gap-3 rounded-full bg-pastel-yellow border border-light-primary px-4 py-2.5 font-body text-label-md text-light-on-surface transition-colors'
    : 'flex items-center justify-between gap-3 rounded-full px-4 py-2.5 font-body text-label-md text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors';
}

export function MobileNavDrawer({
  open,
  onClose,
  libraryCount,
  isNavActive,
  shopifyDomain,
  onOpenShopifyModal,
  onCreateFirstAd,
  onOpenLegal,
  language,
  onToggleLanguage,
}: MobileNavDrawerProps) {
  const brandSpaceItems = getBrandSpaceNavItems(libraryCount);
  const creationToolItems = CREATION_NAV_ITEMS.filter((item) => item.to !== '/');

  useEffect(() => {
    if (!open) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
          className="fixed inset-0 z-[70] lg:hidden bg-light-surface-card text-light-on-surface flex flex-col justify-between overflow-y-auto overscroll-contain"
        >
          <div>
            {/* Mobile Menu Header */}
            <header className="px-4 py-3.5 border-b border-light-outline-variant flex items-center justify-between gap-3 bg-light-surface-card sticky top-0 z-10">
              <Link to="/" onClick={onClose} className="flex items-center shrink-0">
                <AdCrexLogo className="h-7 w-auto object-contain" />
              </Link>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close mobile menu"
                className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
              >
                <X className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </header>

            {/* Quick Actions */}
            <div className="px-4 pt-4 pb-2 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateFirstAd();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-3.5 py-2.5 transition-transform duration-state-change hover:-translate-y-0.5"
              >
                <span className="font-body text-label-md">Create Ad</span>
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShopifyModal();
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-light-outline-variant px-3.5 py-2.5 font-body text-label-md transition-colors ${
                  shopifyDomain
                    ? 'bg-pastel-mint/60 text-success hover:bg-pastel-mint'
                    : 'bg-light-surface text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <Store className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {shopifyDomain ? 'Store Connected' : 'Connect Store'}
                </span>
              </button>
            </div>

            {/* Navigation Sections */}
            <div className="px-4 py-4 flex flex-col gap-5">
              {/* OVERVIEW */}
              <nav aria-label="Dashboard overview" className="flex flex-col gap-1">
                <Link
                  to="/"
                  onClick={onClose}
                  className={mobileNavRowClass(isNavActive('/'))}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <LayoutGrid className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">Dashboard</span>
                  </span>
                </Link>
              </nav>

              {/* CREATION */}
              <nav aria-label="Creation tools" className="flex flex-col gap-1">
                <span className="px-3 pb-1 font-body text-label-sm text-light-outline uppercase tracking-wider">
                  Creation
                </span>
                {creationToolItems.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={onClose}
                    className={mobileNavRowClass(isNavActive(to))}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>
                  </Link>
                ))}
              </nav>

              {/* BRAND SPACE */}
              <nav aria-label="Brand space" className="flex flex-col gap-1">
                <span className="px-3 pb-1 font-body text-label-sm text-light-outline uppercase tracking-wider">
                  Brand Space
                </span>
                {brandSpaceItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onClose}
                      className={mobileNavRowClass(isNavActive(item.to))}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {'count' in item && item.count > 0 && (
                        <span className="rounded-full bg-light-surface-container px-2 py-0.5 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                          {item.count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              {/* ACCOUNT */}
              <nav aria-label="Account" className="flex flex-col gap-1">
                <span className="px-3 pb-1 font-body text-label-sm text-light-outline uppercase tracking-wider">
                  Account
                </span>
                {ACCOUNT_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onClose}
                      className={mobileNavRowClass(isNavActive(item.to))}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {'badge' in item && item.badge && (
                        <span className="rounded-full bg-pastel-mint px-2 py-0.5 font-body text-label-sm text-success">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Menu Footer */}
          <footer className="px-5 py-4 border-t border-light-outline-variant bg-light-surface flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 font-body text-label-sm text-light-on-surface-variant">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLegal('privacy');
                }}
                className="hover:text-light-on-surface transition-colors"
              >
                Privacy Policy
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLegal('terms');
                }}
                className="hover:text-light-on-surface transition-colors"
              >
                Terms
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label={`Switch language (current ${language})`}
              className="inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language}</span>
            </button>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
