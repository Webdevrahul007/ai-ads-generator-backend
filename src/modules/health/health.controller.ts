import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { RedisService } from '../redis/redis.service';
import { StorageService } from '../storage/storage.service';

@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly storageService: StorageService,
  ) {}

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
      if (!this.dataSource.isInitialized) {
        return { ok: false, error: 'MySQL DataSource not initialized' };
      }
      await this.dataSource.query('SELECT 1');
      return { ok: true, latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'MySQL health check failed',
      };
    }
  }
}
