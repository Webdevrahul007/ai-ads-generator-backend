import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../../database/entities/identity.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
} from '../../database/entities/platform-admin.entities';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProviderEntity,
      ProviderSettingEntity,
      FeatureFlagEntity,
      AdminSettingEntity,
      UserEntity,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
