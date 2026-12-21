import { Global, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
} from '../../database/entities/platform-admin.entities';
import { CreatifyAdapter } from './adapters/creatify.adapter';
import { FalAiAdapter } from './adapters/fal-ai.adapter';
import { FluxAdapter } from './adapters/flux.adapter';
import { HeyGenAdapter } from './adapters/heygen.adapter';
import { NanoBananaAdapter } from './adapters/nano-banana.adapter';
import { ShotstackAdapter } from './adapters/shotstack.adapter';
import { ProviderRegistryService } from './provider-registry.service';
import { ProviderRouterService } from './provider-router.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([ProviderEntity, ProviderSettingEntity, FeatureFlagEntity]),
  ],
  providers: [
    ProviderRegistryService,
    ProviderRouterService,
    NanoBananaAdapter,
    FluxAdapter,
    FalAiAdapter,
    ShotstackAdapter,
    HeyGenAdapter,
    CreatifyAdapter,
  ],
  exports: [ProviderRegistryService, ProviderRouterService, HeyGenAdapter],
})
export class ProvidersModule implements OnModuleInit {
  constructor(
    private readonly registry: ProviderRegistryService,
    private readonly nanoBanana: NanoBananaAdapter,
    private readonly flux: FluxAdapter,
    private readonly falAi: FalAiAdapter,
    private readonly shotstack: ShotstackAdapter,
    private readonly heyGen: HeyGenAdapter,
    private readonly creatify: CreatifyAdapter,
  ) {}

  onModuleInit(): void {
    this.registry.registerAdapter(this.nanoBanana);
    this.registry.registerAdapter(this.flux);
    this.registry.registerAdapter(this.falAi);
    this.registry.registerAdapter(this.shotstack);
    this.registry.registerAdapter(this.heyGen);
    this.registry.registerAdapter(this.creatify);
  }
}
