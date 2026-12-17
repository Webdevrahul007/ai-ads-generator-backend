import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
} from '@tanstack/react-router';
import { FullPageLoadingSkeleton } from './components/common';
import { AppShell } from './layouts/AppShell';
import { AdsUploadPage } from './pages/AdsUploadPage';
import { AiImageAdsPage } from './pages/AiImageAdsPage';
import { AiVideoAdsPage } from './pages/AiVideoAdsPage';
import { BrandCreationPage } from './pages/BrandCreationPage';
import { BrandKitsPage } from './pages/BrandKitsPage';
import { CompetitorPage } from './pages/CompetitorPage';
import { DashboardPage } from './pages/DashboardPage';
import { GeneratingPage } from './pages/GeneratingPage';
import { ImageAdEditorPage } from './pages/ImageAdEditorPage';
import { LoginPage } from './pages/LoginPage';
import { ManagePlanPage } from './pages/ManagePlanPage';
import { MyLibraryPage } from './pages/MyLibraryPage';
import { PlanPurchaseFailedPage } from './pages/PlanPurchaseFailedPage';
import { PlanPurchaseSuccessPage } from './pages/PlanPurchaseSuccessPage';
import { PricingPlansPage } from './pages/PricingPlansPage';
import { ProductsPage } from './pages/ProductsPage';
import { PublicAdSharePage } from './pages/PublicAdSharePage';
import { RegisterPage } from './pages/RegisterPage';
import { SeoBlogPostsPage } from './pages/SeoBlogPostsPage';
import { SocialAccountsPage } from './pages/SocialAccountsPage';
import { SocialPreviewPage } from './pages/SocialPreviewPage';
import { UgcAdsPage } from './pages/UgcAdsPage';
import { UgcSocialPreviewPage } from './pages/UgcSocialPreviewPage';
import { UserProfilePage } from './pages/UserProfilePage';
import { DEFAULT_PUBLIC_SHARE_ID } from './utils';

function NotFoundView() {
  return (
    <main className="flex-1 p-8 max-w-xl mx-auto flex flex-col items-center justify-center text-center gap-4">
      <h1 className="font-headline text-headline-md text-light-on-surface">Page not found</h1>
      <p className="font-body text-body-md text-light-on-surface-variant">
        The studio route you requested does not exist. Jump back to your AdCrex workspace below.
      </p>
      <Link
        to="/"
        className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-md"
      >
        Return to Dashboard
      </Link>
    </main>
  );
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  notFoundComponent: NotFoundView,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: DashboardPage,
});

const ugcAdsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ugc-ads',
  component: UgcAdsPage,
});

const aiImageAdsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ai-image-ads',
  component: AiImageAdsPage,
});

const aiVideoAdsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ai-video-ads',
  component: AiVideoAdsPage,
});

const seoBlogPostsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/seo-blog-posts',
  component: SeoBlogPostsPage,
});

const generatingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/generating',
  component: GeneratingPage,
});

const brandKitsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/brand-kits',
  component: BrandKitsPage,
});

const brandCreationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/brand-creation',
  component: BrandCreationPage,
});

const productsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/products',
  component: ProductsPage,
});

const competitorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/competitor',
  component: CompetitorPage,
});

const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/library',
  component: MyLibraryPage,
});

const socialAccountsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/social-accounts',
  component: SocialAccountsPage,
});

const pricingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pricing',
  component: PricingPlansPage,
});

const managePlanRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/manage-plan',
  component: ManagePlanPage,
});

const planPurchaseSuccessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment/success',
  component: PlanPurchaseSuccessPage,
});

const planPurchaseFailedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/payment/failed',
  component: PlanPurchaseFailedPage,
});

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  component: UserProfilePage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const socialPreviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/social-preview',
  component: SocialPreviewPage,
});

const ugcSocialPreviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ugc-social-preview',
  component: UgcSocialPreviewPage,
});

const imageAdEditorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/image-ad-editor',
  component: ImageAdEditorPage,
});

const adsUploadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ads-upload',
  component: AdsUploadPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  component: RegisterPage,
});

const shareIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/share',
  component: () => <PublicAdSharePage fallbackId={DEFAULT_PUBLIC_SHARE_ID} />,
});

const shareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/share/$id',
  component: () => <PublicAdSharePage />,
});

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  ugcAdsRoute,
  aiImageAdsRoute,
  aiVideoAdsRoute,
  seoBlogPostsRoute,
  adsUploadRoute,
  generatingRoute,
  socialPreviewRoute,
  ugcSocialPreviewRoute,
  imageAdEditorRoute,
  brandKitsRoute,
  brandCreationRoute,
  productsRoute,
  competitorRoute,
  libraryRoute,
  socialAccountsRoute,
  pricingRoute,
  managePlanRoute,
  planPurchaseSuccessRoute,
  planPurchaseFailedRoute,
  profileRoute,
  loginRoute,
  registerRoute,
  shareIndexRoute,
  shareRoute,
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPendingComponent: () => <FullPageLoadingSkeleton label="Loading studio workspace…" />,
  defaultPendingMs: 80,
  defaultPendingMinMs: 250,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
