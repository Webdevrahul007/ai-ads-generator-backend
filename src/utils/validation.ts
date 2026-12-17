import type {
  DialogFilterableAvatar,
  ImageAdsPreferredView,
  LibraryItem,
  ThemePreference,
  UgcAdsPreferredView,
  VideoAdsPreferredView,
} from '../types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function toggleSavedLibraryItem(
  items: readonly LibraryItem[],
  candidate: LibraryItem,
): { items: LibraryItem[]; saved: boolean } {
  const exists = items.some((item) => item.id === candidate.id);
  if (exists) {
    return {
      items: items.filter((item) => item.id !== candidate.id),
      saved: false,
    };
  }
  return {
    items: [candidate, ...items],
    saved: true,
  };
}

export function filterLibraryItems(
  items: readonly LibraryItem[],
  typeFilter: 'all' | 'ugc' | 'image' | 'video',
  query: string,
  brandFilter = 'all',
): LibraryItem[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (brandFilter !== 'all' && item.brand !== brandFilter) return false;
    if (!normalized) return true;
    return (
      item.title.toLowerCase().includes(normalized) ||
      item.brand.toLowerCase().includes(normalized) ||
      (item.channel?.toLowerCase().includes(normalized) ?? false) ||
      (item.promptOrScript?.toLowerCase().includes(normalized) ?? false)
    );
  });
}

export function normalizeShopifyDomain(input: string): string | null {
  const cleaned = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!cleaned || cleaned.length < 3 || /\s/.test(cleaned)) return null;
  if (cleaned.endsWith('.myshopify.com')) return cleaned;
  if (cleaned.includes('.')) return cleaned;
  return `${cleaned}.myshopify.com`;
}

export function filterAvatarDialogItems<T extends DialogFilterableAvatar>(
  actors: readonly T[],
  category: string,
  query: string,
): T[] {
  const normalized = query.trim().toLowerCase();
  return actors.filter((actor) => {
    const matchCategory =
      category === 'all' || actor.dialogCategory.toLowerCase() === category.toLowerCase();
    const matchQuery =
      !normalized ||
      actor.label.toLowerCase().includes(normalized) ||
      actor.dialogSubtitle.toLowerCase().includes(normalized) ||
      actor.dialogCategory.toLowerCase().includes(normalized);
    return matchCategory && matchQuery;
  });
}

export function countConnectedAccounts(accounts: readonly { connected: boolean }[]): number {
  return accounts.filter((account) => account.connected).length;
}

export function validateLoginInput(input: { email: string; password: string }): string | null {
  const email = input.email.trim();
  if (!email || !EMAIL_PATTERN.test(email)) {
    return 'Please enter a valid work email address.';
  }
  if (!input.password || input.password.length < 6) {
    return 'Please enter your password (at least 6 characters).';
  }
  return null;
}

export function validateRegistrationInput(input: {
  fullName: string;
  email: string;
  password: string;
  acceptedTerms: boolean;
}): string | null {
  if (!input.fullName.trim()) {
    return 'Please enter your full name.';
  }
  const email = input.email.trim();
  if (!email || !EMAIL_PATTERN.test(email)) {
    return 'Please enter a valid work email address.';
  }
  if (!input.password || input.password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!input.acceptedTerms) {
    return 'Please agree to the Terms of Service and Privacy Policy to continue.';
  }
  return null;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): 'light' | 'dark' {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

export function resolveVideoAdsView(
  hasGeneratedVideoAds: boolean,
  preferredView: VideoAdsPreferredView,
): 'studio' | 'deck' {
  if (!hasGeneratedVideoAds) return 'studio';
  if (preferredView === 'studio') return 'studio';
  return 'deck';
}

export function resolveImageAdsView(
  hasGeneratedImageAds: boolean,
  preferredView: ImageAdsPreferredView,
): 'studio' | 'deck' {
  if (!hasGeneratedImageAds) return 'studio';
  if (preferredView === 'studio') return 'studio';
  return 'deck';
}

export function resolveUgcAdsView(
  hasGeneratedUgcAds: boolean,
  preferredView: UgcAdsPreferredView,
): 'studio' | 'deck' {
  if (!hasGeneratedUgcAds) return 'studio';
  if (preferredView === 'studio') return 'studio';
  return 'deck';
}

export function toggleAllAccountSelection(
  allIds: readonly string[],
  selectedIds: readonly string[],
): string[] {
  const selectedSet = new Set(selectedIds);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedSet.has(id));
  return allSelected ? [] : [...allIds];
}
