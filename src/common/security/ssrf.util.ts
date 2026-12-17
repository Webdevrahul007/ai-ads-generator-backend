import { BadRequestException } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (!ip) return true;

  const unmapped = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  const version = isIP(unmapped);
  if (version === 4) {
    const octets = unmapped.split('.').map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (version === 6) {
    const normalized = unmapped.split('%')[0];
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true; // Link-local fe80::/10
    }
    return false;
  }

  return true;
}

export interface ValidateExternalUrlOptions {
  httpsOnly?: boolean;
  allowedHostSuffixes?: string[];
  skipDnsLookup?: boolean;
}

export async function validateExternalUrl(
  rawUrl: string,
  options: ValidateExternalUrlOptions = {},
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new BadRequestException('Invalid URL format.');
  }

  const allowedSchemes = options.httpsOnly ? ['https:'] : ['http:', 'https:'];
  if (!allowedSchemes.includes(parsed.protocol)) {
    throw new BadRequestException(
      `URL protocol must be ${allowedSchemes.join(' or ')}.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new BadRequestException('Embedded credentials in URL are not allowed.');
  }

  const hostname = parsed.hostname.trim().toLowerCase().replace(/\.$/, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new BadRequestException('Local or internal hostnames are not allowed.');
  }

  if (options.allowedHostSuffixes && options.allowedHostSuffixes.length > 0) {
    const matched = options.allowedHostSuffixes.some((suffix) => {
      const cleanSuffix = suffix.toLowerCase().replace(/^\./, '');
      return hostname === cleanSuffix || hostname.endsWith(`.${cleanSuffix}`);
    });
    if (!matched) {
      throw new BadRequestException(
        `Hostname "${hostname}" is not within the permitted domain allowlist.`,
      );
    }
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new BadRequestException('Private or loopback IP addresses are not allowed.');
    }
    return parsed;
  }

  if (!options.skipDnsLookup) {
    let resolved: Array<{ address: string; family: number }>;
    try {
      resolved = await lookup(hostname, { all: true });
    } catch {
      throw new BadRequestException(`Unable to resolve hostname "${hostname}".`);
    }

    if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
      throw new BadRequestException('Hostname resolves to a restricted network address.');
    }
  }

  return parsed;
}

export async function safeFetch(
  rawUrl: string,
  init: RequestInit & ValidateExternalUrlOptions & { timeoutMs?: number } = {},
): Promise<Response> {
  const { httpsOnly, allowedHostSuffixes, skipDnsLookup, timeoutMs = 10000, ...fetchInit } = init;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= 3; hop += 1) {
    const safeUrl = await validateExternalUrl(currentUrl, {
      httpsOnly,
      allowedHostSuffixes,
      skipDnsLookup,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(safeUrl.toString(), {
        ...fetchInit,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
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
