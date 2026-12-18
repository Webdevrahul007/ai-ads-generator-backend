import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentOrg, CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { ActiveOrgContext, AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import {
  AddMemberDto,
  ConnectShopifyDto,
  CreateBrandKitDto,
  CreateProductDto,
  CreateProjectDto,
  CreateWorkspaceDto,
  ExtractBrandKitDto,
  ImportProductUrlDto,
  UpdateBrandKitDto,
  UpdateMemberRoleDto,
  UpdateProductDto,
  UpdateProjectDto,
  UpdateWorkspaceDto,
} from './dto/workspaces.dto';
import { WorkspacesService } from './workspaces.service';

@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces', version: '1' })
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @ApiTags('Workspaces & Projects')
  @ApiOperation({ summary: 'List workspaces the user belongs to' })
  @Get()
  listMyWorkspaces(@CurrentUser() user: AuthenticatedUser) {
    return this.workspacesService.listWorkspacesForUser(user.id);
  }

  @ApiTags('Workspaces & Projects')
  @ApiOperation({ summary: 'Create a new workspace organization' })
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'workspaces:create' })
  @Post()
  createWorkspace(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWorkspaceDto) {
    return this.workspacesService.createWorkspace(user.id, dto);
  }

  @ApiTags('Workspaces & Projects')
  @ApiOperation({ summary: 'Get workspace details' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('viewer')
  @Get(':orgId')
  getWorkspace(@Param('orgId') orgId: string, @CurrentOrg() orgCtx: ActiveOrgContext) {
    return this.workspacesService.getWorkspace(orgId, orgCtx.role);
  }

  @ApiTags('Workspaces & Projects')
  @ApiOperation({ summary: 'Update workspace settings' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Patch(':orgId')
  updateWorkspace(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.updateWorkspace(orgId, user.id, dto);
  }

  // --- Members ---

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('viewer')
  @Get(':orgId/members')
  listMembers(@Param('orgId') orgId: string) {
    return this.workspacesService.listMembers(orgId);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'workspaces:members:add' })
  @Post(':orgId/members')
  addMember(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentOrg() orgCtx: ActiveOrgContext,
    @Body() dto: AddMemberDto,
  ) {
    return this.workspacesService.addMember(orgId, user.id, orgCtx.role, dto);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Patch(':orgId/members/:memberId')
  updateMemberRole(
    @Param('orgId') orgId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentOrg() orgCtx: ActiveOrgContext,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspacesService.updateMemberRole(orgId, memberId, user.id, orgCtx.role, dto);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Delete(':orgId/members/:memberId')
  removeMember(
    @Param('orgId') orgId: string,
    @Param('memberId') memberId: string,
    @CurrentOrg() orgCtx: ActiveOrgContext,
  ) {
    return this.workspacesService.removeMember(orgId, memberId, orgCtx.role);
  }

  // --- Projects ---

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('viewer')
  @Get(':orgId/projects')
  listProjects(@Param('orgId') orgId: string) {
    return this.workspacesService.listProjects(orgId);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Post(':orgId/projects')
  createProject(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
  ) {
    return this.workspacesService.createProject(orgId, user.id, dto);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Patch(':orgId/projects/:projectId')
  updateProject(
    @Param('orgId') orgId: string,
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.workspacesService.updateProject(orgId, projectId, user.id, dto);
  }

  @ApiTags('Workspaces & Projects')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Delete(':orgId/projects/:projectId')
  deleteProject(@Param('orgId') orgId: string, @Param('projectId') projectId: string) {
    return this.workspacesService.deleteProject(orgId, projectId);
  }

  // --- Brand Kits ---

  @ApiTags('Brand Kits')
  @ApiOperation({ summary: 'List workspace brand kits' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('viewer')
  @Get(':orgId/brand-kits')
  listBrandKits(@Param('orgId') orgId: string) {
    return this.workspacesService.listBrandKits(orgId);
  }

  @ApiTags('Brand Kits')
  @ApiOperation({ summary: 'Create a brand kit' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Post(':orgId/brand-kits')
  createBrandKit(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBrandKitDto,
  ) {
    return this.workspacesService.createBrandKit(orgId, user.id, dto);
  }

  @ApiTags('Brand Kits')
  @ApiOperation({ summary: 'Auto-extract brand kit metadata from a website URL' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'brandkits:extract' })
  @Post(':orgId/brand-kits/extract')
  extractBrandKit(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ExtractBrandKitDto,
  ) {
    return this.workspacesService.extractBrandKitFromUrl(orgId, user.id, dto);
  }

  @ApiTags('Brand Kits')
  @ApiOperation({ summary: 'Update a brand kit' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Patch(':orgId/brand-kits/:brandKitId')
  updateBrandKit(
    @Param('orgId') orgId: string,
    @Param('brandKitId') brandKitId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBrandKitDto,
  ) {
    return this.workspacesService.updateBrandKit(orgId, brandKitId, user.id, dto);
  }

  @ApiTags('Brand Kits')
  @ApiOperation({ summary: 'Delete a brand kit' })
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Delete(':orgId/brand-kits/:brandKitId')
  deleteBrandKit(@Param('orgId') orgId: string, @Param('brandKitId') brandKitId: string) {
    return this.workspacesService.deleteBrandKit(orgId, brandKitId);
  }

  // --- Products ---

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('viewer')
  @Get(':orgId/products')
  listProducts(
    @Param('orgId') orgId: string,
    @Query('brandKitId') brandKitId?: string,
    @Query('category') category?: string,
  ) {
    return this.workspacesService.listProducts(orgId, { brandKitId, category });
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Post(':orgId/products')
  createProduct(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProductDto,
  ) {
    return this.workspacesService.createProduct(orgId, user.id, dto);
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'products:import-url' })
  @Post(':orgId/products/import-url')
  importProductUrl(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ImportProductUrlDto,
  ) {
    return this.workspacesService.importProductFromUrl(orgId, user.id, dto);
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @Patch(':orgId/products/:productId')
  updateProduct(
    @Param('orgId') orgId: string,
    @Param('productId') productId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProductDto,
  ) {
    return this.workspacesService.updateProduct(orgId, productId, user.id, dto);
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Delete(':orgId/products/:productId')
  deleteProduct(@Param('orgId') orgId: string, @Param('productId') productId: string) {
    return this.workspacesService.deleteProduct(orgId, productId);
  }

  // --- Shopify ---

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'shopify:connect' })
  @Post(':orgId/shopify/connect')
  connectShopify(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ConnectShopifyDto,
  ) {
    return this.workspacesService.connectShopify(orgId, user.id, dto);
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('admin')
  @Delete(':orgId/shopify')
  disconnectShopify(@Param('orgId') orgId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workspacesService.disconnectShopify(orgId, user.id);
  }

  @ApiTags('Products & Shopify')
  @UseGuards(OrgAccessGuard)
  @OrgRoles('editor')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'shopify:sync' })
  @Post(':orgId/shopify/sync')
  syncShopifyProducts(@Param('orgId') orgId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.workspacesService.syncShopifyProducts(orgId, user.id);
  }
}
