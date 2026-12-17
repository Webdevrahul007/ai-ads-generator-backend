import 'reflect-metadata';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { validateEnv } from '../config/env.schema';
import { ALL_DATABASE_ENTITIES } from './entities';

export function loadDotEnvIfPresent(envPath = join(process.cwd(), '.env')): void {
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function buildDataSourceOptions(): DataSourceOptions {
  loadDotEnvIfPresent();
  const env = validateEnv(process.env);

  return {
    type: 'mysql',
    host: env.MYSQL_HOST,
    port: env.MYSQL_PORT,
    username: env.MYSQL_USER,
    password: env.MYSQL_PASSWORD,
    database: env.MYSQL_DATABASE,
    charset: 'utf8mb4',
    timezone: 'Z',
    synchronize: false,
    logging: env.MYSQL_LOGGING,
    extra: {
      connectionLimit: env.MYSQL_POOL_SIZE,
    },
    entities: [...ALL_DATABASE_ENTITIES],
    migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
    migrationsTableName: 'typeorm_migrations',
  };
}

const AppDataSource = new DataSource(buildDataSourceOptions());

export default AppDataSource;
