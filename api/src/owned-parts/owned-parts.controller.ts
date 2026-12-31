import {
  AddOwnedPartApiResponse,
  AddOwnedPartApiResponseSchema,
  AddOwnedPartRequestSchema,
  AddSetApiResponse,
  AddSetApiResponseSchema,
  AddSetRequestSchema,
  GetOwnedPartsApiResponse,
  GetOwnedPartsApiResponseSchema,
  GetOwnedPartsQuerySchema,
  ImportOwnedPartsApiResponse,
  OwnedPartsFiltersApiResponse,
  OwnedPartsFiltersApiResponseSchema,
  ImportOwnedPartsApiResponseSchema,
  ImportOwnedPartsRequestSchema,
  RemoveOwnedPartQuerySchema,
  UpdateOwnedPartApiResponse,
  UpdateOwnedPartApiResponseSchema,
  UpdateOwnedPartRequestSchema,
  type AddOwnedPartRequest,
  type AddSetRequest,
  type GetOwnedPartsQuery,
  type ImportOwnedPartsRequest,
  type RemoveOwnedPartQuery,
  type UpdateOwnedPartRequest,
} from '@brick-match/shared-types';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { type Response } from 'express';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { ZodValidationPipe } from 'src/common/pipes/zod-validation.pipe';
import { parseOwnedPartsCsv } from './owned-parts-csv';
import { OwnedPartsService } from './owned-parts.service';

@Controller({ path: 'owned-parts', version: '1' })
@ApiTags('Owned Parts')
@UseGuards(JwtAuthGuard)
export class OwnedPartsController {
  constructor(private readonly ownedPartsService: OwnedPartsService) {}

  @Post('sets')
  @ApiOperation({ summary: 'Add all parts from an owned set' })
  async addSet(
    @CurrentUser('sub') userId: string,
    @Body(new ZodValidationPipe(AddSetRequestSchema))
    request: AddSetRequest,
  ): Promise<AddSetApiResponse> {
    const data = await this.ownedPartsService.addSet(userId, request);
    return AddSetApiResponseSchema.parse({ data, meta: {} });
  }

  @Post('import')
  @ApiOperation({
    summary:
      'Merge a Part, Color, Quantity CSV into the owned-parts collection',
  })
  async importCsv(
    @CurrentUser('sub') userId: string,
    @Body(new ZodValidationPipe(ImportOwnedPartsRequestSchema))
    request: ImportOwnedPartsRequest,
  ): Promise<ImportOwnedPartsApiResponse> {
    const rows = parseOwnedPartsCsv(request.csv);
    const data = await this.ownedPartsService.mergeImport(userId, rows);
    return ImportOwnedPartsApiResponseSchema.parse({ data, meta: {} });
  }

  @Post()
  @ApiOperation({ summary: 'Add an owned part' })
  async create(
    @CurrentUser('sub') userId: string,
    @Body(new ZodValidationPipe(AddOwnedPartRequestSchema))
    request: AddOwnedPartRequest,
  ): Promise<AddOwnedPartApiResponse> {
    const data = await this.ownedPartsService.create(userId, request);
    return AddOwnedPartApiResponseSchema.parse({ data, meta: {} });
  }

  @Get('export')
  @ApiOperation({
    summary: 'Export the full owned-parts collection as Rebrickable CSV',
  })
  async exportCsv(@CurrentUser('sub') userId: string, @Res() res: Response) {
    const csv = await this.ownedPartsService.exportCsv(userId);

    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="owned-parts.csv"',
    });
    res.send(csv);
  }

  @Get('filters')
  @ApiOperation({
    summary: 'Get distinct colors and categories in the owned-parts collection',
  })
  async getFilters(
    @CurrentUser('sub') userId: string,
  ): Promise<OwnedPartsFiltersApiResponse> {
    const data = await this.ownedPartsService.getFilters(userId);
    return OwnedPartsFiltersApiResponseSchema.parse({ data, meta: {} });
  }

  @Get()
  @ApiOperation({ summary: 'List owned parts' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'partCategoryId', required: false, type: Number })
  @ApiQuery({ name: 'colorId', required: false, type: Number })
  async findAll(
    @CurrentUser('sub') userId: string,
    @Query(new ZodValidationPipe<GetOwnedPartsQuery>(GetOwnedPartsQuerySchema))
    query: GetOwnedPartsQuery,
  ): Promise<GetOwnedPartsApiResponse> {
    const result = await this.ownedPartsService.findAll(userId, query);
    return GetOwnedPartsApiResponseSchema.parse(result);
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove an owned part' })
  @ApiQuery({ name: 'partNum', required: true })
  @ApiQuery({ name: 'colorId', required: true, type: Number })
  async remove(
    @CurrentUser('sub') userId: string,
    @Query(
      new ZodValidationPipe<RemoveOwnedPartQuery>(RemoveOwnedPartQuerySchema),
    )
    query: RemoveOwnedPartQuery,
  ): Promise<void> {
    await this.ownedPartsService.remove(userId, query.partNum, query.colorId);
  }

  @Patch()
  @ApiOperation({ summary: 'Update an owned part' })
  async update(
    @CurrentUser('sub') userId: string,
    @Body(new ZodValidationPipe(UpdateOwnedPartRequestSchema))
    request: UpdateOwnedPartRequest,
  ): Promise<UpdateOwnedPartApiResponse> {
    const data = await this.ownedPartsService.update(userId, request);
    return UpdateOwnedPartApiResponseSchema.parse({ data, meta: {} });
  }

  @Delete('all')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove all owned parts' })
  async removeAll(@CurrentUser('sub') userId: string): Promise<void> {
    await this.ownedPartsService.removeAll(userId);
  }
}
