import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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

@ApiTags('Auth & Sessions')
@Controller({ path: 'auth', version: '1' })
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @RateLimit({ limit: 10, windowSec: 300, keyPrefix: 'auth:register', scope: 'ip', failClosed: true })
  @ApiOperation({ summary: 'Register a new user account' })
  @Post('register')
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'auth:login', scope: 'ip', failClosed: true })
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'auth:sso', scope: 'ip' })
  @ApiOperation({ summary: 'Exchange SSO identity token for AdCrex session' })
  @Post('sso')
  ssoExchange(@Body() dto: SsoExchangeDto, @Req() req: Request) {
    return this.authService.authenticateSso(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'auth:refresh', scope: 'ip' })
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto, extractClientMeta(req));
  }

  @Public()
  @RateLimit({ limit: 5, windowSec: 300, keyPrefix: 'auth:forgot', scope: 'ip', failClosed: true })
  @ApiOperation({ summary: 'Request password reset token' })
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto);
  }

  @Public()
  @RateLimit({ limit: 5, windowSec: 300, keyPrefix: 'auth:reset', scope: 'ip', failClosed: true })
  @ApiOperation({ summary: 'Complete password reset using reset token' })
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Get authenticated user identity' })
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getMe(user.id);
  }

  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Logout and revoke current session' })
  @Post('logout')
  logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogoutDto) {
    return this.authService.logout(user, dto);
  }

  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'List active sessions for current user' })
  @Get('sessions')
  listSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.listSessions(user.id);
  }

  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Revoke a specific active session' })
  @Delete('sessions/:sessionId')
  revokeSession(@CurrentUser() user: AuthenticatedUser, @Param('sessionId') sessionId: string) {
    return this.authService.revokeSession(user.id, sessionId);
  }
}
