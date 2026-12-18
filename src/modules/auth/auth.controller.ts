import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser, Public } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { extractClientIp, RateLimit, RateLimitGuard } from '../../common/guards/rate-limit.guard';
import { AuthService, type SessionClientMeta } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  SsoExchangeDto,
} from './dto/auth.dto';

export function extractClientMeta(req: Request): SessionClientMeta {
  const ua = req.headers['user-agent'];
  return {
    userAgent: typeof ua === 'string' ? ua : null,
    ipAddress: extractClientIp(req),
  };
}

@Controller({ path: 'auth', version: '1' })
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @RateLimit({ limit: 10, windowSec: 300, keyPrefix: 'auth:register', scope: 'ip', failClosed: true })
  @Post('register')
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'auth:login', scope: 'ip', failClosed: true })
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'auth:sso', scope: 'ip' })
  @Post('sso')
  ssoExchange(@Body() dto: SsoExchangeDto, @Req() req: Request) {
    return this.authService.authenticateSso(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'auth:refresh', scope: 'ip' })
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 5, windowSec: 300, keyPrefix: 'auth:forgot', scope: 'ip', failClosed: true })
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto);
  }

  @Public()
  @RateLimit({ limit: 5, windowSec: 300, keyPrefix: 'auth:reset', scope: 'ip', failClosed: true })
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @Post('logout')
  logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogoutDto) {
    return this.authService.logout(user, dto);
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.listSessions(user.id);
  }

  @Delete('sessions/:sessionId')
  revokeSession(@CurrentUser() user: AuthenticatedUser, @Param('sessionId') sessionId: string) {
    return this.authService.revokeSession(user.id, sessionId);
  }
}
