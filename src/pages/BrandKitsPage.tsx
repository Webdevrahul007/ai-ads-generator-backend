import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Palette, Plus, Wand2 } from 'lucide-react';
import { EmptyStateSection, MediaImage } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  extractDomainFromUrl,
  formatEmptyCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
} from '../utils';
import { BrandKitEditorPanel } from './BrandKits/sections/BrandKitEditorPanel';
import { BrandKitLivePreview } from './BrandKits/sections/BrandKitLivePreview';

export function BrandKitsPage() {
  const navigate = useNavigate();
  const {
    brandKits,
    activeBrandKitId,
    setActiveBrandKitId,
    updateBrandKit,
    updateUgcDraft,
    showToast,
    startGlobalLoading,
    stopGlobalLoading,
  } = useAdCrexStore();
  const svgInputRef = useRef<HTMLInputElement>(null);

  const activeKit = brandKits.find((kit) => kit.id === activeBrandKitId) ?? brandKits[0] ?? null;

  const [extractUrl, setExtractUrl] = useState(activeKit ? `https://${activeKit.domain}` : '');
  const [syncBadge, setSyncBadge] = useState<'Synced' | 'Extracting…' | 'Saved'>('Synced');
  const [primaryColor, setPrimaryColor] = useState(activeKit?.primaryColor ?? '#141414');
  const [secondaryColor, setSecondaryColor] = useState(activeKit?.secondaryColor ?? '#FFE27A');
  const [badgeTint, setBadgeTint] = useState(activeKit?.badgeTint ?? '#CDEFD9');
  const [canvasColor, setCanvasColor] = useState(activeKit?.canvasColor ?? '#FAF8F4');
  const [font, setFont] = useState(activeKit?.font ?? 'Bricolage Grotesque');
  const [voiceTone, setVoiceTone] = useState(activeKit?.voiceTone ?? 'Editorial & Direct');
  const [guidelines, setGuidelines] = useState(activeKit?.guidelines ?? '');

  useEffect(() => {
    if (!activeKit) return;
    setExtractUrl(`https://${activeKit.domain}`);
    setPrimaryColor(activeKit.primaryColor);
    setSecondaryColor(activeKit.secondaryColor);
    setBadgeTint(activeKit.badgeTint);
    setCanvasColor(activeKit.canvasColor);
    setFont(activeKit.font);
    setVoiceTone(activeKit.voiceTone);
    setGuidelines(activeKit.guidelines);
    setSyncBadge('Synced');
  }, [activeKit]);

  const extractTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (extractTimerRef.current !== null) window.clearTimeout(extractTimerRef.current);
      stopGlobalLoading('brand-extract');
    };
  }, [stopGlobalLoading]);

  const handleExtract = () => {
    if (!activeKit) return;
    const cleanDomain = extractDomainFromUrl(extractUrl);
    setSyncBadge('Extracting…');
    startGlobalLoading({
      id: 'brand-extract',
      mode: 'skeleton',
      label: `Extracting brand kit from ${cleanDomain}…`,
    });
    if (extractTimerRef.current !== null) window.clearTimeout(extractTimerRef.current);
    extractTimerRef.current = window.setTimeout(() => {
      updateBrandKit(activeKit.id, { domain: cleanDomain });
      setSyncBadge('Synced');
      stopGlobalLoading('brand-extract');
      showToast(`Extracted logos, palette, and voice from ${cleanDomain}`);
      extractTimerRef.current = null;
    }, 450);
  };

  const handleSaveKit = () => {
    if (!activeKit) return;
    updateBrandKit(activeKit.id, {
      primaryColor: primaryColor.toUpperCase(),
      secondaryColor: secondaryColor.toUpperCase(),
      badgeTint: badgeTint.toUpperCase(),
      canvasColor: canvasColor.toUpperCase(),
      font,
      voiceTone,
      guidelines,
    });
    setSyncBadge('Saved');
    showToast(`Saved Brand Kit: ${activeKit.name}`);
  };

  const handleUploadSvg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast(`Uploaded brand mark: ${file.name}`);
  };

  if (!activeKit) {
    const preset = PAGE_EMPTY_STATE_PRESETS.brandKits;
    return (
      <main
        id="brand-kits"
        className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Brand Kits
            </h1>
            <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
              Keep your logos, colors, fonts, and brand voice synced across every AI ad.
            </p>
          </div>
          <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
            <Palette className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{formatEmptyCountLabel(brandKits.length, 'brand kit')}</span>
          </span>
        </div>

        <EmptyStateSection
          icon={<Palette className="w-7 h-7" aria-hidden="true" />}
          title={preset.title}
          description={preset.description}
          primaryAction={{
            label: preset.primaryLabel,
            to: '/brand-creation',
          }}
          secondaryAction={{
            label: preset.secondaryLabel ?? 'Import Brand URL',
            to: '/brand-creation',
          }}
          ariaLabel="Empty brand kits state"
          testId="brand-kits-empty-state"
        />
      </main>
    );
  }

  return (
    <main
      id="brand-kits"
      className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-7"
    >
      {/* Header & Quick URL Import */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Brand Kits
          </h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
            Keep your logos, colors, fonts, and brand voice synced across every AI ad.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 bg-light-surface-card border border-light-outline-variant rounded-2xl sm:rounded-full p-2 sm:p-1.5 shadow-sm min-w-0">
            <input
              id="kit-import-url"
              type="url"
              value={extractUrl}
              onChange={(e) => setExtractUrl(e.target.value)}
              aria-label="Website URL to extract brand kit"
              className="border-0 bg-transparent px-4 py-2 font-body text-body-sm text-light-on-surface focus:outline-none w-full min-w-0 sm:w-44 2xl:w-56"
            />
            <button
              id="kit-import-btn"
              type="button"
              onClick={handleExtract}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-body text-label-md whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5 shrink-0"
            >
              <Wand2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Extract Brand Kit</span>
            </button>
          </div>

          <Link
            to="/brand-creation"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2.5 font-body text-label-md text-light-on-surface whitespace-nowrap hover:bg-pastel-yellow transition-colors shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>New Brand</span>
          </Link>
        </div>
      </div>

      {/* Saved Brand Kits Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {brandKits.map((kit) => {
          const isActive = kit.id === activeKit.id;
          return (
            <button
              key={kit.id}
              type="button"
              onClick={() => setActiveBrandKitId(kit.id)}
              className={`kit-card rounded-xl p-4 text-left flex items-center justify-between gap-3 transition-colors ${
                isActive
                  ? 'bg-pastel-yellow/50 border border-light-primary'
                  : 'bg-light-surface-card border border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <MediaImage
                  src={kit.image}
                  alt={kit.name}
                  className="w-12 h-12 rounded-md object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-headline text-label-lg text-light-on-surface truncate">
                    {kit.name}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {kit.domain} · {kit.adCount} ads
                  </div>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 font-body text-label-sm shrink-0 ${
                  isActive
                    ? 'bg-light-surface-card text-light-on-surface'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {isActive ? 'Active' : 'Select'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Brand Kit Editor + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <BrandKitEditorPanel
          activeKit={activeKit}
          svgInputRef={svgInputRef}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          badgeTint={badgeTint}
          canvasColor={canvasColor}
          font={font}
          voiceTone={voiceTone}
          guidelines={guidelines}
          onUploadSvg={handleUploadSvg}
          onPrimaryColorChange={setPrimaryColor}
          onSecondaryColorChange={setSecondaryColor}
          onBadgeTintChange={setBadgeTint}
          onCanvasColorChange={setCanvasColor}
          onFontChange={setFont}
          onVoiceToneChange={setVoiceTone}
          onGuidelinesChange={setGuidelines}
        />

        <BrandKitLivePreview
          activeKit={activeKit}
          syncBadge={syncBadge}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          badgeTint={badgeTint}
          canvasColor={canvasColor}
          voiceTone={voiceTone}
          onSaveKit={handleSaveKit}
          onUseInStudio={() => {
            updateUgcDraft({ brandKit: activeKit.name });
            showToast(`Applied ${activeKit.name} Brand Kit to Ad Studio`);
            navigate({ to: '/' });
          }}
        />
      </div>
    </main>
  );
}
