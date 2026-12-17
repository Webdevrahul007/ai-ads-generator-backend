import {
  Clapperboard,
  FileText,
  FolderHeart,
  Image as ImageIcon,
  LayoutGrid,
  Package,
  Palette,
  Radar,
  Share2,
  Tag,
  User,
  Video,
} from 'lucide-react';
import type { GenerationSource } from '../../types';
import { getGenerationWorkspaceLabel } from '../../utils';

export const LANGUAGES = [
  { code: 'EN', label: 'English (US)' },
  { code: 'ES', label: 'Español' },
  { code: 'FR', label: 'Français' },
  { code: 'DE', label: 'Deutsch' },
  { code: 'PT', label: 'Português' },
  { code: 'JA', label: '日本語' },
] as const;

export const CREATION_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/ugc-ads', label: 'UGC Ads', icon: Clapperboard },
  { to: '/ai-image-ads', label: 'AI Image Ads', icon: ImageIcon },
  { to: '/ai-video-ads', label: 'AI Video Ads', icon: Video },
  { to: '/seo-blog-posts', label: 'SEO Blog Posts', icon: FileText },
] as const;

export const ACCOUNT_NAV_ITEMS = [
  { to: '/social-accounts', label: 'Social Accounts', icon: Share2, badge: 'BEST' as const },
  { to: '/pricing', label: 'Pricing & Plans', icon: Tag },
  { to: '/profile', label: 'User Profile', icon: User },
] as const;

export function getBrandSpaceNavItems(libraryCount: number) {
  return [
    { to: '/brand-kits', label: 'Brand Kits', icon: Palette },
    { to: '/products', label: 'Products', icon: Package },
    { to: '/competitor', label: 'Competitor', icon: Radar },
    {
      to: '/library',
      label: 'My Library',
      icon: FolderHeart,
      count: libraryCount,
    },
  ] as const;
}

export function getWorkspaceTitle(pathname: string, generationSource: GenerationSource): string {
  switch (pathname) {
    case '/':
      return 'Dashboard';
    case '/ugc-ads':
      return 'UGC Ads Studio';
    case '/ai-image-ads':
      return 'AI Image Ads Studio';
    case '/ai-video-ads':
      return 'AI Video Ads Studio';
    case '/seo-blog-posts':
      return 'SEO Blog Posts';
    case '/brand-kits':
      return 'Brand Kits';
    case '/brand-creation':
      return 'Create Brand';
    case '/products':
      return 'Products';
    case '/competitor':
      return 'Competitor Spy';
    case '/library':
      return 'My Library';
    case '/social-accounts':
      return 'Social Accounts';
    case '/pricing':
      return 'Pricing & Plans';
    case '/manage-plan':
      return 'Manage Plan';
    case '/profile':
      return 'User Profile';
    case '/generating':
      return getGenerationWorkspaceLabel(generationSource);
    case '/social-preview':
      return 'Social Preview';
    case '/ugc-social-preview':
      return 'UGC Social Preview';
    case '/image-ad-editor':
      return 'Image Ad Editor';
    case '/ads-upload':
      return 'Ads Upload';
    case '/login':
      return 'Sign In';
    case '/register':
      return 'Create Account';
    default:
      return 'AdCrex Studio';
  }
}

export function navLinkClass(active: boolean): string {
  return active
    ? 'flex items-center gap-2.5 rounded-full bg-pastel-yellow border border-light-primary px-3 py-2.5 text-left font-body text-label-md text-light-on-surface transition-colors'
    : 'flex items-center gap-2.5 rounded-full px-3 py-2 text-left font-body text-label-md text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors';
}
