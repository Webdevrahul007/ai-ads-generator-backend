export const LOG_REDACT_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers["proxy-authorization"]',
  'req.headers.cookie',
  'req.headers["set-cookie"]',
  'req.headers["x-api-key"]',
  'req.headers["x-bootstrap-secret"]',
  'req.headers["x-share-password"]',
  'req.headers["x-shopify-access-token"]',
  'req.headers["x-shopify-hmac-sha256"]',
  'req.headers["stripe-signature"]',
  'req.headers["x-webhook-secret"]',
  'req.headers["x-webhook-signature"]',
  'res.headers["set-cookie"]',
  'req.body.password',
  'req.body.currentPassword',
  'req.body.newPassword',
  'req.body.confirmPassword',
  'req.body.refreshToken',
  'req.body.accessToken',
  'req.body.idToken',
  'req.body.token',
  'req.body.secret',
  'req.body.bootstrapSecret',
  'req.body.clientSecret',
  'req.body.apiKey',
  'req.body.webhookSecret',
  'req.body.shopifyAccessToken',
  'req.body.code',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.refreshToken',
  '*.accessToken',
  '*.idToken',
  '*.token',
  '*.secret',
  '*.bootstrapSecret',
  '*.clientSecret',
  '*.apiKey',
  '*.webhookSecret',
  '*.shopifyAccessToken',
];

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'code',
  'state',
  'password',
  'secret',
  'api_key',
  'apikey',
  'key',
  'signature',
  'sig',
  'x-amz-signature',
  'x-amz-security-token',
  'x-amz-credential',
]);

export function redactUrlQuery(rawUrl: string): string {
  if (!rawUrl || !rawUrl.includes('?')) {
    return rawUrl;
  }
  const qIdx = rawUrl.indexOf('?');
  const base = rawUrl.slice(0, qIdx);
  const queryAndHash = rawUrl.slice(qIdx + 1);
  const hashIdx = queryAndHash.indexOf('#');
  const queryPart = hashIdx >= 0 ? queryAndHash.slice(0, hashIdx) : queryAndHash;
  const hashPart = hashIdx >= 0 ? queryAndHash.slice(hashIdx) : '';

  const sanitizedPairs = queryPart.split('&').map((pair) => {
    if (!pair) return pair;
    const eqIdx = pair.indexOf('=');
    const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
    let decodedKey = rawKey;
    try {
      decodedKey = decodeURIComponent(rawKey);
    } catch {
      // keep rawKey if malformed percent encoding
    }
    if (SENSITIVE_QUERY_KEYS.has(decodedKey.trim().toLowerCase())) {
      return `${rawKey}=[REDACTED]`;
    }
    return pair;
  });

  return `${base}?${sanitizedPairs.join('&')}${hashPart}`;
}

export function redactTextSecrets(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi, '$1 [REDACTED]')
    .replace(/(https?:\/\/)([^/\s:@]+):([^@\s/]+)@/gi, '$1[REDACTED]@')
    .replace(
      /\b(?:sk_live|sk_test|pk_live|pk_test|rk_live|rk_test|whsec|shpat|shpca|shpss)_[A-Za-z0-9_-]{8,}\b/g,
      '[REDACTED]',
    )
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]')
    .replace(
      /(\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|bootstrap[_-]?secret|webhook[_-]?secret|password|secret|signature)\s*[:=]\s*)(["']?)[^\s,;'"&)]+\2/gi,
      '$1[REDACTED]',
    )
    .replace(/https?:\/\/[^\s"'<>]+/gi, (matchedUrl) => redactUrlQuery(matchedUrl));
}

export function sanitizeUpstreamErrorMessage(raw: string, maxLength = 200): string {
  const withoutControls = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/<[^>]{1,120}>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const redacted = redactTextSecrets(withoutControls);
  if (!redacted) {
    return 'Upstream request failed';
  }
  return redacted.length > maxLength ? `${redacted.slice(0, maxLength)}...` : redacted;
}
