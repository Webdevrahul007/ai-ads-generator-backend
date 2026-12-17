import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPublicKey, verify as cryptoVerify, type JsonWebKey as NodeJwk } from 'node:crypto';
import type { AuthConfig } from '../../config/configuration';
import type { OAuthProvider } from '../../database/entities/identity.entities';
import type { SsoExchangeDto } from './dto/auth.dto';

export interface VerifiedSsoProfile {
  provider: OAuthProvider;
  providerUserId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  avatarUrl: string | null;
  accessToken?: string;
  refreshToken?: string;
}

interface AppleJwk extends NodeJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
}

@Injectable()
export class SsoVerifierService {
  private readonly authConfig: AuthConfig;

  constructor(configService: ConfigService) {
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async verify(dto: SsoExchangeDto): Promise<VerifiedSsoProfile> {
    switch (dto.provider) {
      case 'google':
        return this.verifyGoogle(dto);
      case 'github':
        return this.verifyGithub(dto);
      case 'apple':
        return this.verifyApple(dto);
      default:
        throw new BadRequestException('Unsupported SSO provider.');
    }
  }

  private async verifyGoogle(dto: SsoExchangeDto): Promise<VerifiedSsoProfile> {
    let idToken = dto.idToken;
    let accessToken: string | undefined;
    let refreshToken: string | undefined;

    if (!idToken && dto.code) {
      const { googleClientId, googleClientSecret } = this.authConfig.sso;
      if (!googleClientId || !googleClientSecret) {
        throw new ServiceUnavailableException('Google OAuth client credentials are not configured.');
      }
      if (!dto.redirectUri) {
        throw new BadRequestException('redirectUri is required when exchanging a Google code.');
      }

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: dto.code,
          client_id: googleClientId,
          client_secret: googleClientSecret,
          redirect_uri: dto.redirectUri,
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenRes.ok) {
        throw new UnauthorizedException('Google authorization code exchange failed.');
      }
      const tokenBody = (await tokenRes.json()) as {
        id_token?: string;
        access_token?: string;
        refresh_token?: string;
      };
      idToken = tokenBody.id_token;
      accessToken = tokenBody.access_token;
      refreshToken = tokenBody.refresh_token;
    }

    if (!idToken) {
      throw new BadRequestException('Either idToken or code is required for Google SSO.');
    }

    const infoUrl = new URL('https://oauth2.googleapis.com/tokeninfo');
    infoUrl.searchParams.set('id_token', idToken);
    const infoRes = await fetch(infoUrl.toString());
    if (!infoRes.ok) {
      throw new UnauthorizedException('Invalid Google ID token.');
    }

    const claims = (await infoRes.json()) as {
      sub?: string;
      aud?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      picture?: string;
    };

    const expectedAudience = this.authConfig.sso.googleClientId;
    if (expectedAudience && claims.aud !== expectedAudience) {
      throw new UnauthorizedException('Google token audience mismatch.');
    }

    const emailVerified = claims.email_verified === true || claims.email_verified === 'true';
    if (!claims.sub || !claims.email || !emailVerified) {
      throw new UnauthorizedException('Google account must have a verified email address.');
    }

    return {
      provider: 'google',
      providerUserId: claims.sub,
      email: claims.email.toLowerCase(),
      emailVerified: true,
      fullName: claims.name?.trim() || claims.email.split('@')[0],
      avatarUrl: claims.picture ?? null,
      accessToken,
      refreshToken,
    };
  }

  private async verifyGithub(dto: SsoExchangeDto): Promise<VerifiedSsoProfile> {
    if (!dto.code) {
      throw new BadRequestException('Authorization code is required for GitHub SSO.');
    }

    const { githubClientId, githubClientSecret } = this.authConfig.sso;
    if (!githubClientId || !githubClientSecret) {
      throw new ServiceUnavailableException('GitHub OAuth client credentials are not configured.');
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: githubClientId,
        client_secret: githubClientSecret,
        code: dto.code,
        ...(dto.redirectUri ? { redirect_uri: dto.redirectUri } : {}),
      }),
    });

    if (!tokenRes.ok) {
      throw new UnauthorizedException('GitHub authorization code exchange failed.');
    }
    const tokenBody = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenBody.access_token) {
      throw new UnauthorizedException('GitHub did not return an access token.');
    }

    const headers = {
      Authorization: `Bearer ${tokenBody.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'adcrex-backend',
    };

    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', { headers }),
      fetch('https://api.github.com/user/emails', { headers }),
    ]);

    if (!userRes.ok) {
      throw new UnauthorizedException('Failed to fetch GitHub user profile.');
    }

    const ghUser = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      avatar_url?: string | null;
      email?: string | null;
    };

    let primaryEmail = ghUser.email ?? null;
    let emailVerified = false;

    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const chosen = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified);
      if (chosen) {
        primaryEmail = chosen.email;
        emailVerified = true;
      }
    }

    if (!ghUser.id || !primaryEmail || !emailVerified) {
      throw new UnauthorizedException('GitHub account must have a verified email address.');
    }

    return {
      provider: 'github',
      providerUserId: String(ghUser.id),
      email: primaryEmail.toLowerCase(),
      emailVerified: true,
      fullName: ghUser.name?.trim() || ghUser.login || primaryEmail.split('@')[0],
      avatarUrl: ghUser.avatar_url ?? null,
      accessToken: tokenBody.access_token,
    };
  }

  private async verifyApple(dto: SsoExchangeDto): Promise<VerifiedSsoProfile> {
    if (!dto.idToken) {
      throw new BadRequestException('idToken is required for Apple Sign-In.');
    }

    const parts = dto.idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Malformed Apple ID token.');
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      kid?: string;
      alg?: string;
    };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      iss?: string;
      aud?: string;
      exp?: number;
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
    };

    if (!header.kid || header.alg !== 'RS256') {
      throw new UnauthorizedException('Unsupported Apple ID token signature algorithm.');
    }

    const jwksRes = await fetch('https://appleid.apple.com/auth/keys');
    if (!jwksRes.ok) {
      throw new ServiceUnavailableException('Unable to fetch Apple JWKS keys.');
    }

    const { keys } = (await jwksRes.json()) as { keys?: AppleJwk[] };
    const matchingKey = keys?.find((k) => k.kid === header.kid);
    if (!matchingKey) {
      throw new UnauthorizedException('Apple signing key not found.');
    }

    const publicKey = createPublicKey({ key: matchingKey, format: 'jwk' });
    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`);
    const signature = Buffer.from(signatureB64, 'base64url');
    const validSig = cryptoVerify('RSA-SHA256', signingInput, publicKey, signature);
    if (!validSig) {
      throw new UnauthorizedException('Invalid Apple ID token signature.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.iss !== 'https://appleid.apple.com' || !payload.exp || payload.exp <= nowSec) {
      throw new UnauthorizedException('Expired or invalid Apple ID token claims.');
    }

    const expectedAudience = this.authConfig.sso.appleClientId;
    if (expectedAudience && payload.aud !== expectedAudience) {
      throw new UnauthorizedException('Apple token audience mismatch.');
    }

    const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
    if (!payload.sub || !payload.email || !emailVerified) {
      throw new UnauthorizedException('Apple account must provide a verified email address.');
    }

    return {
      provider: 'apple',
      providerUserId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: true,
      fullName: payload.email.split('@')[0],
      avatarUrl: null,
    };
  }
}
