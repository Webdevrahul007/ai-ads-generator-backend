import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Public, Roles } from '../../common/auth/auth.decorators';
import { RateLimit, RateLimitGuard } from '../../common/guards/rate-limit.guard';
import { SystemRolesGuard } from '../auth/guards/system-roles.guard';
import { WebhooksService } from './webhooks.service';

@Controller({ path: 'webhooks', version: '1' })
@UseGuards(RateLimitGuard)
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Public()
  @Post('stripe')
  handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    return this.webhooksService.handleStripeWebhook(req.rawBody, signature);
  }

  @Public()
  @RateLimit({ limit: 120, windowSec: 60, keyPrefix: 'webhooks:provider' })
  @Post('providers/:source')
  handleProviderWebhook(
    @Param('source') source: string,
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
  ) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
    return this.webhooksService.handleProviderWebhook(
      source,
      raw,
      payload ?? {},
      req.headers as Record<string, string | string[] | undefined>,
    );
  }

  @Public()
  @RateLimit({ limit: 120, windowSec: 60, keyPrefix: 'webhooks:shopify' })
  @Post('shopify')
  handleShopifyWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
  ) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
    return this.webhooksService.handleShopifyWebhook(
      raw,
      payload ?? {},
      req.headers as Record<string, string | string[] | undefined>,
    );
  }
}

@Controller({ path: 'admin/webhooks', version: '1' })
@UseGuards(SystemRolesGuard)
@Roles('admin', 'super_admin')
export class AdminWebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Get()
  listWebhookEvents(@Query('source') source?: string, @Query('status') status?: string) {
    return this.webhooksService.listWebhookEventsAdmin(source, status);
  }

  @Post(':webhookEventId/replay')
  replayWebhook(@Param('webhookEventId') webhookEventId: string) {
    return this.webhooksService.replayWebhookEventAdmin(webhookEventId);
  }
}
