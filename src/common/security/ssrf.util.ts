import { BadRequestException } from '@nestjs/common';
import dns from 'node:dns/promises';
import { isIP } from 'node:net';

const SENSITIVE_REDIRECT_HEADERS = [
  'authorization',
  'cookie',
  'proxy-authorization',
  'x-api-key',
  'x-goog-api-key',
  'x-shopify-access-token',
  'x-key',
];

const RESTRICTED_EXACT_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
  'host.docker.internal',
  'gateway.docker.internal',
  'kubernetes',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

const RESTRICTED_HOSTNAME_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
  '.home.arpa',
  '.corp',
  '.lan',
  '.home',
  '.intranet',
  '.arpa',
  '.onion',
  '.invalid',
];

function stripBracketsAndZone(raw: string): string {
  return raw
    .trim()
    .replace(/^\[|\]$/g, '')
    .split('%')[0]
    .trim()
    .toLowerCase();
}

function isPrivateIpv4Octets(octets: number[]): boolean {
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8 ("This network")
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF protocol assignments
  if (a === 192 && b === 0 && c === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true; // 224.0.0.0/4 Multicast & 240.0.0.0/4 Reserved/Broadcast
  return false;
}

function parseIpv6Hextets(raw: string): number[] | null {
  const cleaned = stripBracketsAndZone(raw);
  if (isIP(cleaned) !== 6) return null;

  let working = cleaned;
  const lastColon = working.lastIndexOf(':');
  const tail = lastColon >= 0 ? working.slice(lastColon + 1) : '';
  let ipv4TailWords: number[] | null = null;

  if (tail.includes('.')) {
    const octets = tail.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null;
    }
    ipv4TailWords = [(octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]];
    working = `${working.slice(0, lastColon)}:0:0`;
    // Rebuild cleanly keeping :: compression intact
    const prefix = cleaned.slice(0, lastColon);
    working = prefix.endsWith(':') ? `${prefix}:` : prefix;
    return parseIpv6WithEmbeddedTail(working, ipv4TailWords);
  }

  return parseIpv6WithEmbeddedTail(cleaned, null);
}

function parseIpv6WithEmbeddedTail(addr: string, tailWords: number[] | null): number[] | null {
  const targetTotalWords = tailWords ? 6 : 8;
  const doubleColonParts = addr.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(':');
    const words: number[] = [];
    for (const token of tokens) {
      if (!/^[0-9a-f]{1,4}$/i.test(token)) return null;
      words.push(Number.parseInt(token, 16));
    }
    return words;
  };

  if (doubleColonParts.length === 1) {
    const words = parseSide(doubleColonParts[0]);
    if (!words || words.length !== targetTotalWords) return null;
    return tailWords ? [...words, ...tailWords] : words;
  }

  const left = parseSide(doubleColonParts[0]);
  const right = parseSide(doubleColonParts[1]);
  if (!left || !right) return null;
  const missing = targetTotalWords - (left.length + right.length);
  if (missing < 1) return null;

  const zeros = new Array<number>(missing).fill(0);
  const full = [...left, ...zeros, ...right];
  return tailWords ? [...full, ...tailWords] : full;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = stripBracketsAndZone(rawIp);
  if (!ip) return true;

  const version = isIP(ip);
  if (version === 4) {
    const octets = ip.split('.').map(Number);
    return isPrivateIpv4Octets(octets);
  }

  if (version === 6) {
    const words = parseIpv6Hextets(ip);
    if (!words || words.length !== 8) return true;

    const [w0, w1, w2, w3, w4, w5, w6, w7] = words;

    // ::/128 (unspecified) and ::1/128 (loopback)
    if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0 && w5 === 0 && w6 === 0 && w7 <= 1) {
      return true;
    }

    // ::ffff:0:0/96 (IPv4-mapped) & ::/96 (deprecated IPv4-compatible)
    if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0 && (w5 === 0xffff || w5 === 0)) {
      return isPrivateIpv4Octets([(w6 >> 8) & 0xff, w6 & 0xff, (w7 >> 8) & 0xff, w7 & 0xff]);
    }

    // ::ffff:0:0:0/96 (IPv4-translated SIIT)
    if (w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0xffff && w5 === 0) {
      return isPrivateIpv4Octets([(w6 >> 8) & 0xff, w6 & 0xff, (w7 >> 8) & 0xff, w7 & 0xff]);
    }

    // 64:ff9b::/96 & 64:ff9b:1::/48 (NAT64)
    if (w0 === 0x0064 && w1 === 0xff9b && ((w2 === 0 && w3 === 0 && w4 === 0 && w5 === 0) || w2 === 1)) {
      return true;
    }

    // 100::/64 (Discard-Only)
    if (w0 === 0x0100 && w1 === 0 && w2 === 0 && w3 === 0) return true;

    // 2001::/32 (Teredo), 2001:2::/48 (BMWG), 2001:db8::/32 (Documentation), 2002::/16 (6to4)
    if (w0 === 0x2001 && w1 === 0x0000) return true;
    if (w0 === 0x2001 && w1 === 0x0002 && w2 === 0x0000) return true;
    if (w0 === 0x2001 && w1 === 0x0db8) return true;
    if (w0 === 0x2002) return true;

    // fc00::/7 (Unique Local Addresses)
    if ((w0 & 0xfe00) === 0xfc00) return true;

    // fe80::/10 (Link-Local) & fec0::/10 (Deprecated Site-Local)
    if ((w0 & 0xffc0) === 0xfe80) return true;
    if ((w0 & 0xffc0) === 0xfec0) return true;

    // ff00::/8 (Multicast)
    if ((w0 & 0xff00) === 0xff00) return true;

    return false;
  }

  return true;
}

export function isRestrictedHostname(rawHostname: string): boolean {
  const hostname = stripBracketsAndZone(rawHostname).replace(/\.$/, '');
  if (!hostname) return true;

  if (isIP(hostname) !== 0) {
    return isPrivateOrReservedIp(hostname);
  }

  // Block single-label internal service names (e.g. redis, mysql, metadata, minio)
  if (!hostname.includes('.')) {
    return true;
  }

  if (RESTRICTED_EXACT_HOSTNAMES.has(hostname)) {
    return true;
  }

  return RESTRICTED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
}

export interface ValidateExternalUrlOptions {
  httpsOnly?: boolean;
  allowedHostSuffixes?: string[];
}

export function validateExternalUrlSyntax(
  rawUrl: string,
  options: ValidateExternalUrlOptions = {},
): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BadRequestException('Invalid URL format.');
  }

  const httpsOnly = options.httpsOnly !== false;
  const allowedSchemes = httpsOnly ? ['https:'] : ['http:', 'https:'];
  if (!allowedSchemes.includes(parsed.protocol)) {
    throw new BadRequestException(
      `URL protocol must be ${allowedSchemes.join(' or ')}.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestException('Embedded credentials in URL are not allowed.');
  }

  if (parsed.port) {
    const allowedPort = httpsOnly ? '443' : '';
    if (parsed.port !== allowedPort && !( !httpsOnly && (parsed.port === '80' || parsed.port === '443'))) {
      throw new BadRequestException('Custom network ports are not allowed on external URLs.');
    }
  }

  const hostname = stripBracketsAndZone(parsed.hostname).replace(/\.$/, '');
  if (!hostname) {
    throw new BadRequestException('URL hostname is required.');
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new BadRequestException('Private or loopback IP addresses are not allowed.');
    }
  } else if (isRestrictedHostname(hostname)) {
    throw new BadRequestException('Local or internal hostnames are not allowed.');
  }

  if (options.allowedHostSuffixes && options.allowedHostSuffixes.length > 0) {
    const matched = options.allowedHostSuffixes.some((suffix) => {
      const cleanSuffix = suffix.trim().toLowerCase().replace(/^\./, '');
      return Boolean(cleanSuffix) && (hostname === cleanSuffix || hostname.endsWith(`.${cleanSuffix}`));
    });
    if (!matched) {
      throw new BadRequestException(
        `Hostname "${hostname}" is not within the permitted domain allowlist.`,
      );
    }
  }

  return parsed;
}

export async function validateExternalUrl(
  rawUrl: string,
  options: ValidateExternalUrlOptions = {},
): Promise<URL> {
  const parsed = validateExternalUrlSyntax(rawUrl, options);
  const hostname = stripBracketsAndZone(parsed.hostname).replace(/\.$/, '');

  if (isIP(hostname) !== 0) {
    return parsed;
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await dns.lookup(hostname, { all: true });
  } catch {
    throw new BadRequestException(`Unable to resolve hostname "${hostname}".`);
  }

  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new BadRequestException('Hostname resolves to a restricted network address.');
  }

  return parsed;
}

export async function assertSameProviderDomainUrl(
  candidateUrl: string,
  baseUrl: string,
): Promise<URL> {
  let baseHostname: string;
  try {
    baseHostname = stripBracketsAndZone(new URL(baseUrl).hostname).replace(/\.$/, '');
  } catch {
    throw new BadRequestException('Invalid provider base URL configuration.');
  }

  const labels = baseHostname.split('.').filter(Boolean);
  const MULTI_PART_SECOND_LEVEL_LABELS = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac']);
  const hasTwoPartTld =
    labels.length >= 3 &&
    labels[labels.length - 1].length === 2 &&
    MULTI_PART_SECOND_LEVEL_LABELS.has(labels[labels.length - 2]);
  const allowSuffix = hasTwoPartTld
    ? labels.slice(-3).join('.')
    : labels.length >= 2
      ? labels.slice(-2).join('.')
      : baseHostname;

  return validateExternalUrl(candidateUrl, {
    httpsOnly: true,
    allowedHostSuffixes: [allowSuffix],
  });
}

export async function safeFetch(
  rawUrl: string,
  init: RequestInit & ValidateExternalUrlOptions & { timeoutMs?: number } = {},
): Promise<Response> {
  const { httpsOnly = true, allowedHostSuffixes, timeoutMs = 10000, ...fetchInit } = init;
  let currentUrl = rawUrl;
  let initialOrigin: string | null = null;
  const method = (fetchInit.method || 'GET').toUpperCase();

  for (let hop = 0; hop <= 3; hop += 1) {
    const safeUrl = await validateExternalUrl(currentUrl, {
      httpsOnly,
      allowedHostSuffixes,
    });
    if (initialOrigin === null) {
      initialOrigin = safeUrl.origin;
    }

    const requestHeaders = new Headers(fetchInit.headers);
    if (safeUrl.origin !== initialOrigin) {
      for (const headerName of SENSITIVE_REDIRECT_HEADERS) {
        requestHeaders.delete(headerName);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(safeUrl.toString(), {
        ...fetchInit,
        headers: requestHeaders,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        if (method !== 'GET' && method !== 'HEAD') {
          throw new BadRequestException('Redirects are not allowed for non-idempotent requests.');
        }
        const location = response.headers.get('location');
        if (!location || hop === 3) {
          throw new BadRequestException('Too many or invalid redirects while fetching external URL.');
        }
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }

      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new BadRequestException('External request failed.');
}
