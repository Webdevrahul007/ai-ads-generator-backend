import { Controller, Get, HttpStatus, Logger, Res, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Public } from '../../common/auth/auth.decorators';
import { RequestContext } from '../../common/context/request-context';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { RedisService } from '../redis/redis.service';
import { StorageService } from '../storage/storage.service';

@ApiTags('System & Health')
@Controller({ version: VERSION_NEUTRAL })
export class RootStatusController {
  @Public()
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'health:root', scope: 'ip' })
  @ApiOperation({ summary: 'API root service status' })
  @Get()
  getRoot() {
    return {
      service: 'adcrex-backend',
      status: 'running',
      apiVersion: 'v1',
      healthEndpoint: '/v1/health',
      requestId: RequestContext.getRequestId() ?? 'unknown',
      timestamp: new Date().toISOString(),
    };
  }
}

@ApiTags('System & Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly storageService: StorageService,
  ) {}

  @Public()
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'health:check', scope: 'ip' })
  @ApiOperation({ summary: 'Check service and dependency readiness' })
  @Get()
  async check(@Res() res: Response): Promise<void> {
    const mysqlOk = await this.checkMysql();
    const redisCheck = await this.redisService.ping();
    const storage = this.storageService.getStorageSummary();

    const allHealthy = mysqlOk && redisCheck.ok;
    const statusCode = allHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;

    res.status(statusCode).json({
      status: allHealthy ? 'ok' : 'degraded',
      requestId: RequestContext.getRequestId() ?? 'unknown',
      timestamp: new Date().toISOString(),
      services: {
        mysql: { ok: mysqlOk },
        redis: { ok: redisCheck.ok },
        storage: {
          ok: true,
          provider: storage.provider,
        },
      },
    });
  }

  private async checkMysql(): Promise<boolean> {
    try {
      await Promise.race([
        (async () => {
          if (!this.dataSource.isInitialized) {
            await this.dataSource.initialize();
          }
          await this.dataSource.query('SELECT 1');
        })(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('MySQL connection timeout')), 1500),
        ),
      ]);
      return true;
    } catch (err) {
      this.logger.warn(
        `MySQL health check failed: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
      return false;
    }
  }
}
