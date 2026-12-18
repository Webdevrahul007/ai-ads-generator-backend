import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import {
  GenerateImageDto,
  ToggleFavoriteDto,
  UpdateImageCanvasDto,
} from './dto/image-generation.dto';
import { ImageGenerationService } from './image-generation.service';

@ApiTags('Image Studio')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/studios/image', version: '1' })
@UseGuards(OrgAccessGuard)
export class ImageGenerationController {
  constructor(private readonly imageService: ImageGenerationService) {}

  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'studio:image:generate' })
  @Post('generate')
  generate(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateImageDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.imageService.enqueueGeneration(orgId, user.id, dto, reqId);
  }

  @OrgRoles('viewer')
  @Get('images')
  listImages(
    @Param('orgId') orgId: string,
    @Query('projectId') projectId?: string,
    @Query('mode') mode?: string,
    @Query('favorited') favorited?: string,
  ) {
    return this.imageService.listImages(orgId, {
      projectId,
      mode,
      favorited: favorited === 'true',
    });
  }

  @OrgRoles('viewer')
  @Get('images/:imageId')
  getImage(@Param('orgId') orgId: string, @Param('imageId') imageId: string) {
    return this.imageService.getImage(orgId, imageId);
  }

  @OrgRoles('editor')
  @Patch('images/:imageId/canvas')
  updateCanvas(
    @Param('orgId') orgId: string,
    @Param('imageId') imageId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateImageCanvasDto,
  ) {
    return this.imageService.updateCanvasLayers(orgId, imageId, user.id, dto);
  }

  @OrgRoles('editor')
  @Patch('images/:imageId/favorite')
  toggleFavorite(
    @Param('orgId') orgId: string,
    @Param('imageId') imageId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ToggleFavoriteDto,
  ) {
    return this.imageService.setFavorite(orgId, imageId, user.id, dto.isFavorited);
  }

  @OrgRoles('admin')
  @Delete('images/:imageId')
  deleteImage(@Param('orgId') orgId: string, @Param('imageId') imageId: string) {
    return this.imageService.deleteImage(orgId, imageId);
  }
}
