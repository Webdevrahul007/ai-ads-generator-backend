import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import type { MysqlConfig } from '../config/configuration';
import { ALL_DATABASE_ENTITIES } from './entities';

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
          logging: mysql.logging,
          retryAttempts: 2,
          retryDelay: 1000,
          extra: {
            connectionLimit: mysql.poolSize,
            waitForConnections: true,
            enableKeepAlive: true,
          },
          entities: [...ALL_DATABASE_ENTITIES],
          migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
