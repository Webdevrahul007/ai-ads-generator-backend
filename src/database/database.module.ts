import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import type { MysqlConfig } from '../config/configuration';
import { ALL_DATABASE_ENTITIES } from './entities';

const dbLogger = new Logger('DatabaseModule');

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const mysql = configService.getOrThrow<MysqlConfig>('mysql');
        return {
          type: 'mysql',
          host: mysql.host,
          port: mysql.port,
          username: mysql.user,
          password: mysql.password,
          database: mysql.database,
          charset: 'utf8mb4',
          timezone: 'Z',
          synchronize: false,
          migrationsRun: false,
          manualInitialization: true,
          logging: mysql.logging,
          retryAttempts: 1,
          retryDelay: 500,
          extra: {
            connectionLimit: mysql.poolSize,
            waitForConnections: true,
            enableKeepAlive: true,
          },
          entities: [...ALL_DATABASE_ENTITIES],
          migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
        };
      },
      dataSourceFactory: async (options) => {
        if (!options) {
          throw new Error('TypeORM DataSource options are required');
        }
        const dataSource = new DataSource(options);
        try {
          await dataSource.initialize();
        } catch (err) {
          if (process.env.NODE_ENV === 'production') {
            throw err;
          }
          await (dataSource as unknown as { buildMetadatas: () => Promise<void> }).buildMetadatas();
          const message = err instanceof Error ? err.message : String(err);
          dbLogger.warn(
            `MySQL connection deferred on startup (${message}). API will boot in degraded mode until MySQL is reachable.`,
          );
        }
        return dataSource;
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
