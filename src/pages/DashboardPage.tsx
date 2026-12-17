import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  buildAdsUploadSeedFromCreative,
  DASHBOARD_PUBLIC_ADS,
  DASHBOARD_RECENT_CREATIVES,
  INITIAL_DASHBOARD_PLATFORMS,
  publicAdToCreativeItem,
  STORAGE_KEYS,
  toggleDashboardPlatform,
  writeStorage,
  type DashboardCreativeItem,
  type DashboardPlatformConnection,
  type DashboardPlatformId,
  type DashboardPublicAdCategory,
  type DashboardPublicAdItem,
} from '../utils';
import {
  AdGenerationHubSection,
  BrandIdentitySection,
  DashboardCreativePreviewModal,
  GeneratedCreativesSection,
  PlatformConnectionsSection,
  PublicAdsShowcaseSection,
} from './Dashboard/sections';

export function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useAdCrexStore();
  const [platforms, setPlatforms] = useState<DashboardPlatformConnection[]>(() => [
    ...INITIAL_DASHBOARD_PLATFORMS,
  ]);
  const [publicAdCategory, setPublicAdCategory] =
    useState<DashboardPublicAdCategory>('all');
  const [previewCreative, setPreviewCreative] =
    useState<DashboardCreativeItem | null>(null);

  const handleTogglePlatform = (platformId: DashboardPlatformId) => {
    const target = platforms.find((item) => item.id === platformId);
    const nextActive = target ? !target.active : true;
    setPlatforms((prev) => toggleDashboardPlatform(prev, platformId));
    if (target) {
      showToast(
        `${target.name} connection ${nextActive ? 'activated' : 'paused'}`,
      );
    }
  };

  const handlePublishCreative = (creative: DashboardCreativeItem) => {
    writeStorage(
      STORAGE_KEYS.adsUploadSeed,
      buildAdsUploadSeedFromCreative(creative),
    );
    setPreviewCreative(null);
    showToast(`Loaded "${creative.title}" into Ads Upload`);
    navigate({ to: '/ads-upload' });
  };

  const handlePreviewPublicAd = (item: DashboardPublicAdItem) => {
    setPreviewCreative(publicAdToCreativeItem(item));
  };

  const handleRemixPublicAd = (item: DashboardPublicAdItem) => {
    showToast(`Opening "${item.title}" in studio`);
    navigate({ to: item.studioRoute });
  };

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-6">
      {/* ROW 1: AI Ad Generation Hub + Brand Identity Extracted */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <AdGenerationHubSection />
        <BrandIdentitySection />
      </section>

      {/* ROW 2: AI Generated Creatives & Previews + Publishing & Platform Connections */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <GeneratedCreativesSection
          creatives={DASHBOARD_RECENT_CREATIVES}
          onPreviewCreative={setPreviewCreative}
        />
        <PlatformConnectionsSection
          platforms={platforms}
          onTogglePlatform={handleTogglePlatform}
        />
      </section>

      {/* ROW 3: Public Ads Showcase (Image Ads, Video Ads, UGC Ads) */}
      <PublicAdsShowcaseSection
        items={DASHBOARD_PUBLIC_ADS}
        activeCategory={publicAdCategory}
        onChangeCategory={setPublicAdCategory}
        onPreviewPublicAd={handlePreviewPublicAd}
        onRemixPublicAd={handleRemixPublicAd}
      />

      {/* Creative Preview Modal */}
      <DashboardCreativePreviewModal
        creative={previewCreative}
        onClose={() => setPreviewCreative(null)}
        onPublishCreative={handlePublishCreative}
      />
    </main>
  );
}
