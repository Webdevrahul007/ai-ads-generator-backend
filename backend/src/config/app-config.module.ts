import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { buildTypedConfig } from './configuration';
import { validateEnv } from './env.schema';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      envFilePath: ['.env.local', '.env'],
      validate: (raw) => validateEnv(raw),
      load: [
        () => {
          const validated = validateEnv(process.env);
          return buildTypedConfig(validated);
        },
      ],
    }),
  ],
})
export class AppConfigModule {}
