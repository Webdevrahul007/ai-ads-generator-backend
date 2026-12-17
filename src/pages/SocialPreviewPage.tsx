import { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Search, ThumbsUp } from 'lucide-react';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { getArtboardDimensions } from '../lib/svgCanvasEditor';
import {
  buildPublicShareUrl,
  createPublicShareFromSocialPreview,
  formatBrandDomain,
  getBrandMonogram,
  getSocialPublishCopy,
  STORAGE_KEYS,
  writeStorage,
  type AdsUploadSeed,
} from '../utils';
import {
  SocialPreviewSidebar,
  type BannerStyle,
} from './SocialPreview/sections/SocialPreviewSidebar';
import { FacebookPreviewCard } from './SocialPreview/sections/FacebookPreviewCard';
import { GooglePreviewCard } from './SocialPreview/sections/GooglePreviewCard';

export function SocialPreviewPage() {
  const navigate = useNavigate();
  const {
    socialPreviewItem,
    savedImageCanvasLayers,
    openImageEditor,
    setVideoPreview,
    savePublicShare,
    showToast,
  } = useAdCrexStore();

  const [platform, setPlatform] = useState<'facebook' | 'google'>('facebook');
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [customiseOpen, setCustomiseOpen] = useState(false);
  const [primaryCopy, setPrimaryCopy] = useState(socialPreviewItem.primaryCopy);
  const [bannerHeadline, setBannerHeadline] = useState(socialPreviewItem.bannerHeadline);
  const [showHeadlineStrip, setShowHeadlineStrip] = useState(true);
  const [bannerStyle, setBannerStyle] = useState<BannerStyle>('ink');
  const [liked, setLiked] = useState(false);
  const [publishedPlatform, setPublishedPlatform] = useState<'facebook' | 'google' | null>(null);
  const [latestShareId, setLatestShareId] = useState<string | null>(null);

  useEffect(() => {
    setPrimaryCopy(socialPreviewItem.primaryCopy);
    setBannerHeadline(socialPreviewItem.bannerHeadline);
    setPublishedPlatform(null);
    setLiked(false);
    setLatestShareId(null);
  }, [socialPreviewItem]);

  const isVideo = socialPreviewItem.adType === 'video';
  const savedCanvasLayers = !isVideo ? savedImageCanvasLayers[socialPreviewItem.id] : undefined;
  const previewArtboard = getArtboardDimensions(socialPreviewItem.ratio);
  const brandDomain = formatBrandDomain(socialPreviewItem.brand);
  const brandMonogram = getBrandMonogram(socialPreviewItem.brand);
  const publishCopy = getSocialPublishCopy(platform);

  const bannerThemeClass =
    bannerStyle === 'yellow'
      ? 'bg-pastel-yellow/95 text-light-on-surface'
      : bannerStyle === 'blue'
        ? 'bg-pastel-blue/95 text-light-on-surface'
        : 'bg-light-primary/85 text-light-on-primary';

  const sitelinks =
    socialPreviewItem.brand === 'Velo Nord'
      ? ['Shop 24-lb E-Bike', 'Book Test Ride', 'Free City Shipping']
      : [`Shop ${socialPreviewItem.brand}`, 'View Best Sellers', 'Free Express Shipping'];

  const handleShare = () => {
    const record = savePublicShare(
      createPublicShareFromSocialPreview({
        item: socialPreviewItem,
        primaryCopy,
        bannerHeadline,
        platform,
      }),
    );
    const shareUrl = buildPublicShareUrl(window.location.origin, record.id);
    setLatestShareId(record.id);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    showToast(`Copied public share link: /share/${record.id}`);
  };

  const handleDownload = () => {
    showToast(
      `Downloading "${socialPreviewItem.title}" (${socialPreviewItem.ratio}${
        isVideo && socialPreviewItem.duration ? ` · ${socialPreviewItem.duration} MP4` : ' PNG'
      })`,
    );
  };

  const handlePublish = () => {
    setPublishedPlatform(platform);
    writeStorage<AdsUploadSeed>(STORAGE_KEYS.adsUploadSeed, {
      adName: bannerHeadline.trim() || socialPreviewItem.title,
      brand: socialPreviewItem.brand,
      primaryText: primaryCopy,
      mediaUrl: socialPreviewItem.customSvgPreview || socialPreviewItem.image,
      destinationUrl: `https://${brandDomain}`,
      accountLabel:
        platform === 'google' ? 'Google Ads · #71904' : 'Meta Ads · #48219',
      returnTo: '/social-preview',
    });
    navigate({ to: '/ads-upload' });
  };

  const handlePreviewVideo = () => {
    if (!isVideo) return;
    setVideoPreview({
      id: socialPreviewItem.id,
      title: socialPreviewItem.title,
      brand: socialPreviewItem.brand,
      image: socialPreviewItem.image,
      ratio: socialPreviewItem.ratio,
      duration: socialPreviewItem.duration ?? '15s',
      captionPreview: primaryCopy,
    });
  };

  const handleCustomiseClick = () => {
    if (!isVideo) {
      openImageEditor({
        id: socialPreviewItem.id,
        title: socialPreviewItem.title,
        brand: socialPreviewItem.brand,
        image: socialPreviewItem.image,
        ratio: socialPreviewItem.ratio,
        headline: bannerHeadline,
        primaryCopy,
        returnTo: '/social-preview',
      });
      navigate({ to: '/image-ad-editor' });
      return;
    }
    setCustomiseOpen((open) => !open);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-x-clip bg-light-surface text-light-on-surface">
      <SocialPreviewSidebar
        returnTo={socialPreviewItem.returnTo}
        isVideo={isVideo}
        platform={platform}
        quickEditOpen={quickEditOpen}
        customiseOpen={customiseOpen}
        primaryCopy={primaryCopy}
        bannerHeadline={bannerHeadline}
        showHeadlineStrip={showHeadlineStrip}
        bannerStyle={bannerStyle}
        publishedPlatform={publishedPlatform}
        publishCopy={publishCopy}
        latestShareId={latestShareId}
        onToggleQuickEdit={() => setQuickEditOpen((open) => !open)}
        onPrimaryCopyChange={setPrimaryCopy}
        onBannerHeadlineChange={setBannerHeadline}
        onCustomiseClick={handleCustomiseClick}
        onToggleHeadlineStrip={() => setShowHeadlineStrip((v) => !v)}
        onBannerStyleChange={setBannerStyle}
        onShare={handleShare}
        onDownload={handleDownload}
        onPublish={handlePublish}
      />

      {/* Right Preview Canvas */}
      <div className="flex-1 flex flex-col min-w-0 bg-light-surface-container">
        {/* Top Platform Switcher Bar */}
        <header className="sticky top-0 z-30 bg-light-surface-card border-b border-light-outline-variant px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="font-body text-label-md text-light-on-surface-variant">Preview:</span>
            <button
              id="tab-facebook"
              type="button"
              aria-pressed={platform === 'facebook'}
              onClick={() => setPlatform('facebook')}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-body text-label-md transition-colors ${
                platform === 'facebook'
                  ? 'bg-pastel-blue border-light-primary text-light-on-surface'
                  : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <ThumbsUp className="w-4 h-4" aria-hidden="true" />
              <span>Facebook</span>
            </button>
            <button
              id="tab-google"
              type="button"
              aria-pressed={platform === 'google'}
              onClick={() => setPlatform('google')}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-body text-label-md transition-colors ${
                platform === 'google'
                  ? 'bg-pastel-yellow border-light-primary text-light-on-surface'
                  : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Google</span>
            </button>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full bg-pastel-mint px-3.5 py-1.5 font-body text-label-sm text-success">
            <span className="w-2 h-2 rounded-full bg-success" />
            <span>Live Placement Mockup</span>
          </span>
        </header>

        {/* Centered Social Placement Stage */}
        <main className="flex-1 p-5 sm:p-10 flex items-center justify-center">
          {platform === 'facebook' ? (
            <FacebookPreviewCard
              item={socialPreviewItem}
              brandMonogram={brandMonogram}
              primaryCopy={primaryCopy}
              bannerHeadline={bannerHeadline}
              bannerThemeClass={bannerThemeClass}
              showHeadlineStrip={showHeadlineStrip}
              isVideo={isVideo}
              savedCanvasLayers={savedCanvasLayers}
              previewArtboard={previewArtboard}
              liked={liked}
              onToggleLike={() => setLiked((v) => !v)}
              onComment={() => showToast('Comment preview simulated')}
              onShare={handleShare}
              onPreviewVideo={handlePreviewVideo}
            />
          ) : (
            <GooglePreviewCard
              item={socialPreviewItem}
              brandMonogram={brandMonogram}
              brandDomain={brandDomain}
              bannerHeadline={bannerHeadline}
              primaryCopy={primaryCopy}
              sitelinks={sitelinks}
              isVideo={isVideo}
              onPreviewVideo={handlePreviewVideo}
            />
          )}
        </main>
      </div>
    </div>
  );
}
