import { safeFetch } from '../../../common/security/ssrf.util';
import type { ProviderExecutionContext } from '../interfaces/provider-adapter.interface';
import { parseProviderJsonResponse, ProviderExecutionError } from '../provider-error.util';

export function assertApiKey(ctx: ProviderExecutionContext): string {
  const key = ctx.apiKey?.trim();
  if (!key) {
    throw new ProviderExecutionError(
      ctx.provider.slug,
      'PROVIDER_API_KEY_MISSING',
      `API credentials for provider "${ctx.provider.slug}" are not configured.`,
      { retryable: false, shouldTripCircuit: false, statusCode: 401 },
    );
  }
  return key;
}

export function normalizeBaseUrl(rawUrl: string | null | undefined, fallbackUrl: string): string {
  const base = (rawUrl?.trim() || fallbackUrl).replace(/\/+$/, '');
  return base;
}

export async function providerFetchJson<T>(
  ctx: ProviderExecutionContext,
  url: string,
  init: {
    method?: 'GET' | 'POST' | 'PUT';
    headers?: Record<string, string>;
    body?: unknown;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const timeoutMs = init.timeoutMs ?? ctx.timeoutMs ?? 45_000;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(init.headers ?? {}),
  };
  const body = init.body !== undefined ? JSON.stringify(init.body) : undefined;

  let response: Response;
  if (process.env.NODE_ENV === 'test' && ctx.settings['__e2e_local_sandbox'] === true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      response = await fetch(url, {
        method: init.method ?? 'GET',
        headers,
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } else {
    response = await safeFetch(url, {
      method: init.method ?? 'GET',
      httpsOnly: true,
      timeoutMs,
      headers,
      body,
    });
  }

  return parseProviderJsonResponse<T>(response, ctx.provider.slug);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
