import {
  Controller,
  type MessageEvent,
  NotFoundException,
  Param,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { interval, map, merge, Observable } from 'rxjs';
import { Repository } from 'typeorm';
import { OrgRoles } from '../../common/auth/auth.decorators';
import { GenerationJobEntity } from '../../database/entities/media-generation.entities';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { RealtimeBusService } from './realtime-bus.service';

@ApiTags('Realtime Events')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/events', version: '1' })
@UseGuards(OrgAccessGuard)
export class RealtimeController {
  constructor(
    private readonly realtimeBus: RealtimeBusService,
    @InjectRepository(GenerationJobEntity)
    private readonly jobRepo: Repository<GenerationJobEntity>,
  ) {}

  @OrgRoles('viewer')
  @ApiOperation({ summary: 'Subscribe to Server-Sent Events for workspace job updates' })
  @Sse('stream')
  async streamWorkspaceEvents(
    @Param('orgId') orgId: string,
    @Query('jobId') jobId?: string,
  ): Promise<Observable<MessageEvent>> {
    const normalizedJobId = jobId?.trim() || undefined;
    if (normalizedJobId) {
      const job = await this.jobRepo.findOne({
        where: { id: normalizedJobId, organizationId: orgId },
      });
      if (!job) {
        throw new NotFoundException('Generation job not found in this workspace.');
      }
    }

    const jobEvents$ = this.realtimeBus.observeOrganization(orgId, normalizedJobId).pipe(
      map((evt) => ({
        type: evt.event,
        data: evt,
      })),
    );

    const heartbeat$ = interval(20_000).pipe(
      map(() => ({
        type: 'heartbeat',
        data: { organizationId: orgId, timestamp: new Date().toISOString() },
      })),
    );

    return merge(jobEvents$, heartbeat$);
  }
}
