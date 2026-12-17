import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AuthConfig } from '../../config/configuration';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
} from '../../database/entities/identity.entities';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { OrgAccessGuard } from './guards/org-access.guard';
import { SystemRolesGuard } from './guards/system-roles.guard';
import { SsoVerifierService } from './sso-verifier.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      UserOAuthIdentityEntity,
      UserSessionEntity,
      OrganizationEntity,
      OrganizationMemberEntity,
      ProjectEntity,
    ]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const auth = configService.getOrThrow<AuthConfig>('auth');
        return {
          secret: auth.accessSecret,
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SsoVerifierService,
    JwtAuthGuard,
    SystemRolesGuard,
    OrgAccessGuard,
  ],
  exports: [
    AuthService,
    JwtModule,
    TypeOrmModule,
    JwtAuthGuard,
    SystemRolesGuard,
    OrgAccessGuard,
  ],
})
export class AuthModule {}
