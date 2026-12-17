import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import {
  FullPageLoadingSkeleton,
  LegalModal,
  ShopifyModal,
  ToastBanner,
  TopLoadingProgressBar,
  UpgradePlanModal,
  VideoPreviewModal,
  WorkspaceLoadingSkeleton,
} from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  getGenerationReturnRoute,
  hasLoadingQueryFlag,
  resolveGlobalLoadingSnapshot,
} from '../utils';
import { AppSidebar } from './components/AppSidebar';
import { AppTopBar } from './components/AppTopBar';
import { MobileNavDrawer } from './components/MobileNavDrawer';
import { getWorkspaceTitle } from './components/navConfig';

const ROUTE_TRANSITION_SKELETON_MS = 240;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { pathname, searchStr, routerPending } = useRouterState({
    select: (s) => ({
      pathname: s.location.pathname,
      searchStr: s.location.searchStr,
      routerPending: s.status === 'pending' || s.isLoading,
    }),
  });
  const navigate = useNavigate();
  const {
    libraryItems,
    shopifyDomain,
    language,
    setLanguage,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    setShopifyModalOpen,
    setLegalModal,
    activeGenerationJob,
    resolvedVideoAdsView,
    resolvedImageAdsView,
    resolvedUgcAdsView,
    toast,
    loadingTasks,
  } = useAdCrexStore();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [routeTransitionActive, setRouteTransitionActive] = useState(false);
  const prevPathnameRef = useRef(pathname);

  const isStandalone =
    pathname === '/brand-creation' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/social-preview' ||
    pathname === '/ugc-social-preview' ||
    pathname === '/image-ad-editor' ||
    pathname === '/ads-upload' ||
    pathname === '/payment/success' ||
    pathname === '/payment/failed' ||
    pathname === '/share' ||
    pathname.startsWith('/share/');

  useEffect(() => {
    setMobileDrawerOpen(false);
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    if (isStandalone) {
      setRouteTransitionActive(false);
      return;
    }

    setRouteTransitionActive(true);
    const timer = window.setTimeout(() => {
      setRouteTransitionActive(false);
    }, ROUTE_TRANSITION_SKELETON_MS);

    return () => window.clearTimeout(timer);
  }, [pathname, isStandalone]);

  const forcePreviewLoading = hasLoadingQueryFlag(searchStr);
  const loadingSnapshot = resolveGlobalLoadingSnapshot({
    tasks: loadingTasks,
    routerPending,
    routeTransitionActive,
    forcePreviewLoading,
  });
  const showWorkspaceSkeleton =
    loadingSnapshot.showSkeleton || (routeTransitionActive && !isStandalone);

  const isVideoDeckActive = pathname === '/ai-video-ads' && resolvedVideoAdsView === 'deck';
  const isImageDeckActive = pathname === '/ai-image-ads' && resolvedImageAdsView === 'deck';
  const isUgcDeckActive = pathname === '/ugc-ads' && resolvedUgcAdsView === 'deck';
  const isSeoBlogDeckActive = pathname === '/seo-blog-posts';
  const isFullScreenDeckActive = isVideoDeckActive || isImageDeckActive || isUgcDeckActive;

  const workspaceLabel = getWorkspaceTitle(pathname, activeGenerationJob.source);

  const isNavActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (pathname === '/generating' && to === getGenerationReturnRoute(activeGenerationJob.source)) {
      return true;
    }
    if (to === '/pricing' && pathname === '/manage-plan') return true;
    if (to === '/brand-kits' && pathname === '/brand-creation') return true;
    return pathname === to;
  };

  if (isStandalone) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface overflow-x-clip">
        <TopLoadingProgressBar
          active={loadingSnapshot.active}
          progress={loadingSnapshot.progress}
          label={loadingSnapshot.label}
        />
        {loadingSnapshot.showSkeleton && (
          <FullPageLoadingSkeleton label={loadingSnapshot.label} />
        )}
        <div className={loadingSnapshot.showSkeleton ? 'hidden' : 'contents'}>
          {children}
        </div>
        <ShopifyModal />
        <UpgradePlanModal />
        <VideoPreviewModal />
        <LegalModal />
        <ToastBanner message={toast} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row overflow-x-clip bg-light-surface text-light-on-surface">
      <TopLoadingProgressBar
        active={loadingSnapshot.active}
        progress={loadingSnapshot.progress}
        label={loadingSnapshot.label}
      />

      <AppSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapsed={toggleSidebarCollapsed}
        libraryCount={libraryItems.length}
        isNavActive={isNavActive}
        onOpenLegal={setLegalModal}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 ${
          isFullScreenDeckActive && !showWorkspaceSkeleton ? 'lg:h-screen lg:overflow-hidden' : ''
        }`}
      >
        <AppTopBar
          workspaceLabel={workspaceLabel}
          mobileDrawerOpen={mobileDrawerOpen}
          onToggleMobileDrawer={() => setMobileDrawerOpen((o) => !o)}
          language={language}
          onSelectLanguage={setLanguage}
          shopifyDomain={shopifyDomain}
          onOpenShopifyModal={() => setShopifyModalOpen(true)}
          onCreateFirstAd={() => navigate({ to: '/ugc-ads' })}
        />

        <MobileNavDrawer
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          libraryCount={libraryItems.length}
          isNavActive={isNavActive}
          shopifyDomain={shopifyDomain}
          onOpenShopifyModal={() => setShopifyModalOpen(true)}
          onCreateFirstAd={() => navigate({ to: '/ugc-ads' })}
          onOpenLegal={setLegalModal}
          language={language}
          onToggleLanguage={() => setLanguage(language === 'EN' ? 'ES' : 'EN')}
        />

        {showWorkspaceSkeleton && (
          <WorkspaceLoadingSkeleton label={loadingSnapshot.label} />
        )}
        <div className={showWorkspaceSkeleton ? 'hidden' : 'contents'}>
          {children}
        </div>
      </div>

      <ShopifyModal />
      <UpgradePlanModal />
      <VideoPreviewModal />
      <LegalModal />
      <ToastBanner
        message={toast}
        positionClass={isFullScreenDeckActive || isSeoBlogDeckActive ? 'top-20' : 'bottom-5'}
      />
    </div>
  );
}
