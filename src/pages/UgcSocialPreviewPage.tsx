import { useEffect, useMemo, useRef, useState } from 'react';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import type { UgcPreviewPlatform, UgcPublishStatus } from '../types';
import {
  buildPublicShareUrl,
  createPublicShareFromUgcPreview,
  formatBrandSocialHandle,
  toggleAllAccountSelection,
} from '../utils';
import {
  UgcPublishSidebar,
  type LinkedPublishAccount,
} from './UgcSocialPreview/sections/UgcPublishSidebar';
import { UgcPhonePreviewStage } from './UgcSocialPreview/sections/UgcPhonePreviewStage';

const DEFAULT_SELECTED_ACCOUNT_IDS = ['tiktok', 'instagram', 'youtube'];

export function UgcSocialPreviewPage() {
  const {
    ugcSocialPreviewItem,
    setVideoPreview,
    savePublicShare,
    showToast,
    startGlobalLoading,
    stopGlobalLoading,
  } = useAdCrexStore();

  const [platform, setPlatform] = useState<UgcPreviewPlatform>('tiktok');
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(
    DEFAULT_SELECTED_ACCOUNT_IDS,
  );
  const [publishStatus, setPublishStatus] = useState<UgcPublishStatus>('idle');
  const [publishedAccountNames, setPublishedAccountNames] = useState<string[]>([]);
  const [isUnmuted, setIsUnmuted] = useState<boolean>(true);
  const [liked, setLiked] = useState<boolean>(false);
  const [latestShareId, setLatestShareId] = useState<string | null>(null);
  const postTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setPublishStatus('idle');
    setPublishedAccountNames([]);
    setLiked(false);
    setLatestShareId(null);
    return () => {
      if (postTimerRef.current !== null) window.clearTimeout(postTimerRef.current);
      stopGlobalLoading('ugc-publish');
    };
  }, [ugcSocialPreviewItem.id, stopGlobalLoading]);

  const handleSlug = formatBrandSocialHandle(ugcSocialPreviewItem.brand);
  const ratio = ugcSocialPreviewItem.ratio || '9:16';
  const duration = ugcSocialPreviewItem.duration || '15s';

  const linkedAccounts = useMemo<LinkedPublishAccount[]>(
    () => [
      {
        id: 'tiktok',
        shortName: 'TikTok',
        title: `TikTok · @${handleSlug}.official`,
        subtitle: `Spark Ads · ${ratio} ${ratio === '9:16' ? 'Vertical' : 'Feed'}`,
        badgeBgClass: 'bg-pastel-yellow dark:bg-[#FFE27A] dark:text-[#131314]',
        icon: 'tiktok',
      },
      {
        id: 'instagram',
        shortName: 'Instagram Reels',
        title: `Instagram Reels · @${handleSlug}`,
        subtitle: `Meta Linked · ${ratio} Reels`,
        badgeBgClass: 'bg-pastel-pink dark:bg-[#FFD0E4] dark:text-[#131314]',
        icon: 'instagram',
      },
      {
        id: 'youtube',
        shortName: 'YouTube Shorts',
        title: `YouTube Shorts · ${ugcSocialPreviewItem.brand}`,
        subtitle: `Channel Connected · ${ratio}`,
        badgeBgClass: 'bg-pastel-blue dark:bg-[#CFE3FF] dark:text-[#131314]',
        icon: 'youtube',
      },
      {
        id: 'facebook',
        shortName: 'Facebook Reels',
        title: `Facebook Reels · ${ugcSocialPreviewItem.brand}`,
        subtitle: 'Business Page · act_4829103',
        badgeBgClass: 'bg-pastel-blue dark:bg-[#CFE3FF] dark:text-[#131314]',
        icon: 'facebook',
      },
    ],
    [handleSlug, ratio, ugcSocialPreviewItem.brand],
  );

  const allAccountIds = useMemo(() => linkedAccounts.map((acc) => acc.id), [linkedAccounts]);
  const allSelected =
    selectedAccountIds.length === linkedAccounts.length && linkedAccounts.length > 0;

  const toggleAccount = (accountId: string) => {
    setPublishStatus('idle');
    setSelectedAccountIds((prev) =>
      prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId],
    );
  };

  const handleToggleSelectAll = () => {
    setPublishStatus('idle');
    setSelectedAccountIds((prev) => toggleAllAccountSelection(allAccountIds, prev));
  };

  const handlePublish = () => {
    const chosenNames = linkedAccounts
      .filter((acc) => selectedAccountIds.includes(acc.id))
      .map((acc) => acc.shortName);
    if (chosenNames.length === 0 || publishStatus === 'posting') return;

    setPublishStatus('posting');
    startGlobalLoading({
      id: 'ugc-publish',
      mode: 'bar',
      label: `Publishing to ${chosenNames.join(', ')}…`,
    });
    if (postTimerRef.current !== null) window.clearTimeout(postTimerRef.current);
    postTimerRef.current = window.setTimeout(() => {
      setPublishStatus('posted');
      setPublishedAccountNames(chosenNames);
      stopGlobalLoading('ugc-publish');
      showToast(`Posted UGC video to ${chosenNames.join(', ')}`);
      postTimerRef.current = null;
    }, 450);
  };

  const handleShare = () => {
    const chosenNames = linkedAccounts
      .filter((acc) => selectedAccountIds.includes(acc.id))
      .map((acc) => acc.shortName);
    const record = savePublicShare(
      createPublicShareFromUgcPreview({
        item: ugcSocialPreviewItem,
        selectedPlatforms: chosenNames,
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
    showToast(`Downloading "${ugcSocialPreviewItem.title}" (${ratio} · ${duration} UGC MP4)`);
  };

  const handleOpenVideoModal = () => {
    setVideoPreview({
      id: ugcSocialPreviewItem.id,
      title: ugcSocialPreviewItem.title,
      brand: ugcSocialPreviewItem.brand,
      image: ugcSocialPreviewItem.image,
      ratio,
      duration,
      captionPreview: ugcSocialPreviewItem.hookQuote.replace(/[“”]/g, ''),
    });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-x-clip bg-light-surface text-light-on-surface">
      <UgcPublishSidebar
        returnTo={ugcSocialPreviewItem.returnTo}
        ratio={ratio}
        duration={duration}
        linkedAccounts={linkedAccounts}
        selectedAccountIds={selectedAccountIds}
        allSelected={allSelected}
        publishStatus={publishStatus}
        publishedAccountNames={publishedAccountNames}
        latestShareId={latestShareId}
        onToggleSelectAll={handleToggleSelectAll}
        onToggleAccount={toggleAccount}
        onShare={handleShare}
        onDownload={handleDownload}
        onPublish={handlePublish}
      />

      <UgcPhonePreviewStage
        item={ugcSocialPreviewItem}
        handleSlug={handleSlug}
        ratio={ratio}
        platform={platform}
        isUnmuted={isUnmuted}
        liked={liked}
        onSelectPlatform={setPlatform}
        onToggleMute={() => setIsUnmuted((prev) => !prev)}
        onOpenVideoModal={handleOpenVideoModal}
        onToggleLike={() => setLiked((prev) => !prev)}
        onComment={() => showToast('Comment drawer preview simulated')}
        onShare={handleShare}
      />
    </div>
  );
}
