import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SocialPlatform } from '../../database/entities/social-ads.entities';

export const OAUTH_NONCE_COOKIE_NAME = 'adcrex_social_oauth_nonce';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_OAUTH_STATES = 5000;
const GLOBAL_STORE_KEY = '__adcrex_social_oauth_states__';

export interface PendingSocialOAuthState {
  state: string;
  nonceHash: string;
  organizationId: string;
  userId: string;
  platform: SocialPlatform;
  codeVerifier: string;
  createdAtMs: number;
  expiresAtMs: number;
}

function getPendingStateMap(): Map<string, PendingSocialOAuthState> {
  const host = globalThis as Record<string, unknown>;
  const existing = host[GLOBAL_STORE_KEY];
  if (existing instanceof Map) {
    return existing as Map<string, PendingSocialOAuthState>;
  }
  const created = new Map<string, PendingSocialOAuthState>();
  host[GLOBAL_STORE_KEY] = created;
  return created;
}

function pruneExpiredStates(store: Map<string, PendingSocialOAuthState>, nowMs: number): void {
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      store.delete(key);
    }
  }
  while (store.size >= MAX_PENDING_OAUTH_STATES) {
    const oldest = store.keys().next().value;
    if (!oldest) break;
    store.delete(oldest);
  }
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function createPendingSocialOAuthState(params: {
  organizationId: string;
  userId: string;
  platform: SocialPlatform;
  codeVerifier: string;
}): { state: string; nonce: string; expiresInSec: number } {
  const store = getPendingStateMap();
  const nowMs = Date.now();
  pruneExpiredStates(store, nowMs);

  const state = randomBytes(24).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  const record: PendingSocialOAuthState = {
    state,
    nonceHash: sha256Hex(nonce),
    organizationId: params.organizationId,
    userId: params.userId,
    platform: params.platform,
    codeVerifier: params.codeVerifier,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + OAUTH_STATE_TTL_MS,
  };

  store.set(state, record);
  return { state, nonce, expiresInSec: Math.floor(OAUTH_STATE_TTL_MS / 1000) };
}

export function consumePendingSocialOAuthState(
  state: string | undefined,
  cookieNonce: string | undefined,
): PendingSocialOAuthState | null {
  if (!state || !cookieNonce) {
    return null;
  }

  const store = getPendingStateMap();
  const entry = store.get(state);
  // Single-use: always delete on first lookup
  store.delete(state);

  if (!entry || entry.expiresAtMs <= Date.now()) {
    return null;
  }

  const expected = Buffer.from(entry.nonceHash, 'utf8');
  const actual = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  return entry;
}

export function parseCookieValue(cookieHeader: string | undefined, targetName: string): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const part of pairs) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === targetName) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return undefined;
}

export function buildOAuthNonceCookieHeader(nonce: string, maxAgeSec = 600): string {
  return `${OAUTH_NONCE_COOKIE_NAME}=${encodeURIComponent(nonce)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAgeSec}`;
}

export function clearOAuthNonceCookieHeader(): string {
  return `${OAUTH_NONCE_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0`;
}

export function renderOAuthCallbackHtml(payload: {
  ok: boolean;
  platform?: SocialPlatform;
  accountName?: string;
  error?: string;
}): { html: string; scriptSha256: string } {
  const clientData = JSON.stringify(
    payload.ok
      ? {
          type: 'OAUTH_AUTH_SUCCESS',
          platform: payload.platform,
          accountName: payload.accountName,
        }
      : {
          type: 'OAUTH_AUTH_ERROR',
          error: payload.error || 'OAuth verification failed.',
        },
  ).replace(/</g, '\\u003c');

  const heading = payload.ok
    ? 'Account Connected'
    : 'Authorization Could Not Be Completed';
  const bodyCopy = payload.ok
    ? 'Your social ad account is linked. This window will close automatically.'
    : 'Verification failed or expired. Please return to the app and try connecting again.';

  const inlineScript = `
    (function () {
      var data = ${clientData};
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(data, window.location.origin);
      }
      setTimeout(function () { window.close(); }, 350);
    })();
  `;
  const scriptSha256 = createHash('sha256').update(inlineScript, 'utf8').digest('base64');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AdCrex — Social Authorization</title>
</head>
<body style="font-family: system-ui, sans-serif; padding: 32px; text-align: center; background: #FAF8F4; color: #141414;">
  <h2>${heading}</h2>
  <p>${bodyCopy}</p>
  <script>${inlineScript}</script>
</body>
</html>`;

  return { html, scriptSha256 };
}
