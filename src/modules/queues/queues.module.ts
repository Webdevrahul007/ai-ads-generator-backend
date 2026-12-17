import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import { QueueJobRecordEntity } from '../../database/entities/platform-admin.entities';
import { GenerationWorkersProcessor } from './processors/generation-workers.processor';
import { SystemWorkersProcessor } from './processors/system-workers.processor';
import { QueueManagerService } from './queue-manager.service';
import { WorkerRunnerService } from './worker-runner.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      QueueJobRecordEntity,
      GenerationJobEntity,
      GenerationVariantEntity,
      AssetEntity,
      GeneratedImageEntity,
      GeneratedVideoEntity,
      RenderEntity,
      UgcJobEntity,
    ]),
  ],
  providers: [
    QueueManagerService,
    GenerationWorkersProcessor,
    SystemWorkersProcessor,
    WorkerRunnerService,
  ],
  exports: [QueueManagerService],
})
export class QueuesModule {}
