import { Controller, Get, HttpStatus, Res, VERSION_NEUTRAL } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Public } from '../../common/auth/auth.decorators';
import { RequestContext } from '../../common/context/request-context';
import { RedisService } from '../redis/redis.service';
import { StorageService } from '../storage/storage.service';

@Controller({ version: VERSION_NEUTRAL })
export class RootStatusController {
  @Public()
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

@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly storageService: StorageService,
  ) {}

  @Public()
  @Get()
  async check(@Res() res: Response): Promise<void> {
    const mysqlCheck = await this.checkMysql();
    const redisCheck = await this.redisService.ping();
    const storage = this.storageService.getStorageSummary();

    const allHealthy = mysqlCheck.ok && redisCheck.ok;
    const statusCode = allHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;

    res.status(statusCode).json({
      status: allHealthy ? 'ok' : 'degraded',
      requestId: RequestContext.getRequestId() ?? 'unknown',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      services: {
        mysql: mysqlCheck,
        redis: redisCheck,
        storage: {
          ok: true,
          ...storage,
        },
      },
    });
  }

  private async checkMysql(): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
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
      return { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'MySQL health check failed',
      };
    }
  }
}
