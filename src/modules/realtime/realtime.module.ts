import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationMemberEntity } from '../../database/entities/identity.entities';
import { GenerationJobEntity } from '../../database/entities/media-generation.entities';
import { RealtimeBusService } from './realtime-bus.service';
import { RealtimeController } from './realtime.controller';
import { RealtimeGateway } from './realtime.gateway';

@Global()
@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([OrganizationMemberEntity, GenerationJobEntity]),
  ],
  controllers: [RealtimeController],
  providers: [RealtimeBusService, RealtimeGateway],
  exports: [RealtimeBusService],
})
export class RealtimeModule {}
