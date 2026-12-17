import { Module } from '@nestjs/common';
import { HealthController, RootStatusController } from './health.controller';

@Module({
  controllers: [RootStatusController, HealthController],
})
export class HealthModule {}
