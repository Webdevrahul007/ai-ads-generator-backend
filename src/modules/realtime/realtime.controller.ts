import { Controller, type MessageEvent, Param, Query, Sse, UseGuards } from '@nestjs/common';
import { interval, map, merge, Observable } from 'rxjs';
import { OrgRoles } from '../../common/auth/auth.decorators';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { RealtimeBusService } from './realtime-bus.service';

@Controller({ path: 'workspaces/:orgId/events', version: '1' })
@UseGuards(OrgAccessGuard)
export class RealtimeController {
  constructor(private readonly realtimeBus: RealtimeBusService) {}

  @OrgRoles('viewer')
  @Sse('stream')
  streamWorkspaceEvents(
    @Param('orgId') orgId: string,
    @Query('jobId') jobId?: string,
  ): Observable<MessageEvent> {
    const jobEvents$ = this.realtimeBus.observeOrganization(orgId, jobId).pipe(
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
