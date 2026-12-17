import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Check, Globe, Menu, Sparkles, Store, X } from 'lucide-react';
import { AdCrexLogo } from '../../components/common';
import { LANGUAGES } from './navConfig';

interface AppTopBarProps {
  workspaceLabel: string;
  mobileDrawerOpen: boolean;
  onToggleMobileDrawer: () => void;
  language: string;
  onSelectLanguage: (lang: string) => void;
  shopifyDomain: string | null;
  onOpenShopifyModal: () => void;
  onCreateFirstAd: () => void;
}

export function AppTopBar({
  workspaceLabel,
  mobileDrawerOpen,
  onToggleMobileDrawer,
  language,
  onSelectLanguage,
  shopifyDomain,
  onOpenShopifyModal,
  onCreateFirstAd,
}: AppTopBarProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  return (
    <header
      id="global-app-header"
      className="sticky top-0 z-40 bg-light-surface/95 backdrop-blur-md border-b border-light-outline-variant flex items-center justify-between gap-2 min-[400px]:gap-3 px-3 min-[400px]:px-4 sm:px-6 lg:px-8 py-3"
    >
      <div className="flex items-center gap-2 min-[400px]:gap-3 min-w-0">
        <button
          id="mobile-sidebar-btn"
          type="button"
          onClick={onToggleMobileDrawer}
          aria-label={mobileDrawerOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={mobileDrawerOpen}
          className="lg:hidden w-9 h-9 min-[400px]:w-10 min-[400px]:h-10 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-light-on-surface shrink-0"
        >
          {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <Link to="/" className="lg:hidden flex items-center shrink-0">
          <AdCrexLogo className="h-6 min-[400px]:h-7 w-auto object-contain" />
        </Link>

        <div className="hidden sm:inline-flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-3.5 py-1.5 min-w-0 max-w-full">
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
          <span
            id="top-workspace-label"
            className="font-body text-label-md text-light-on-surface truncate"
          >
            {workspaceLabel}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="relative hidden sm:block">
          <button
            type="button"
            aria-label="Language"
            aria-expanded={langMenuOpen}
            onClick={() => setLangMenuOpen((o) => !o)}
            className="inline-flex h-9 px-2.5 gap-1 rounded-full bg-light-surface-card border border-light-outline-variant items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            <Globe className="w-4 h-4" />
            <span className="font-body text-label-sm text-light-on-surface">{language}</span>
          </button>

          {langMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setLangMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-44 rounded-lg bg-light-surface-card border border-light-outline-variant shadow-md p-1.5 z-40">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      onSelectLanguage(lang.code);
                      setLangMenuOpen(false);
                    }}
                    className="w-full rounded-sm px-3 py-2 flex items-center justify-between text-left font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
                  >
                    <span>{lang.label}</span>
                    {language === lang.code && <Check className="w-3.5 h-3.5 text-success" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenShopifyModal}
          className={`hidden md:inline-flex items-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 font-body text-label-md transition-colors whitespace-nowrap ${
            shopifyDomain
              ? 'bg-pastel-mint/70 text-success hover:bg-pastel-mint'
              : 'bg-light-surface-card text-light-on-surface hover:bg-light-surface-container'
          }`}
        >
          <Store className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
          <span>
            {shopifyDomain ? shopifyDomain.replace('.myshopify.com', '') : 'Connect Shopify Store'}
          </span>
        </button>

        <button
          id="create-first-ad-btn"
          type="button"
          onClick={onCreateFirstAd}
          className="inline-flex items-center gap-1.5 min-[400px]:gap-2 rounded-full bg-light-primary text-light-on-primary px-3 min-[400px]:px-4 sm:px-5 py-2 transition-transform duration-state-change hover:-translate-y-0.5 whitespace-nowrap shrink-0"
        >
          <span className="font-body text-label-md hidden min-[400px]:inline">
            Create Your First Ad
          </span>
          <span className="font-body text-label-md min-[400px]:hidden">Create Ad</span>
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
