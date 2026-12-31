import {
  AddOwnedPartRequest,
  AddOwnedPartResponse,
  AddSetRequest,
  AddSetResponse,
  GetOwnedPartsApiResponse,
  GetOwnedPartsQuery,
  ImportOwnedPartsResponse,
  OwnedPartsFiltersResponse,
  UpdateOwnedPartRequest,
  UpdateOwnedPartResponse,
} from '@brick-match/shared-types';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { DatabaseService } from 'src/database/database.service';
import { isFkViolation, isNumericOverflow } from 'src/database/pg-error';
import {
  colors,
  partCategories,
  parts,
  userOwnedParts,
} from 'src/database/schema';
import {
  serializeOwnedPartsCsv,
  type OwnedPartCsvRow,
} from './owned-parts-csv';

const LOOKUP_BATCH_SIZE = 1000;

function chunkValues<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

@Injectable()
export class OwnedPartsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(
    userId: string,
    request: AddOwnedPartRequest,
  ): Promise<AddOwnedPartResponse> {
    const { partNum, colorId, quantity } = request;

    try {
      const [ownedPart] = await this.databaseService.db
        .insert(userOwnedParts)
        .values({ userId, partNum, colorId, quantity })
        .onConflictDoUpdate({
          target: [
            userOwnedParts.userId,
            userOwnedParts.partNum,
            userOwnedParts.colorId,
          ],
          set: {
            quantity: sql`${userOwnedParts.quantity} + excluded.quantity`,
          },
        })
        .returning({
          partNum: userOwnedParts.partNum,
          colorId: userOwnedParts.colorId,
          quantity: userOwnedParts.quantity,
        });

      if (!ownedPart) {
        throw new InternalServerErrorException('Failed to add owned part');
      }

      return ownedPart;
    } catch (error) {
      if (isFkViolation(error)) {
        throw new BadRequestException('Part or color not found in catalog');
      }
      throw error;
    }
  }

  async addSet(
    userId: string,
    request: AddSetRequest,
  ): Promise<AddSetResponse> {
    const { setNum } = request;
    try {
      const result = await this.databaseService.db.execute<{
        part_num: string;
        color_id: number;
        quantity: number;
      }>(sql`
        INSERT INTO user_owned_parts (user_id, part_num, color_id, quantity)
        SELECT ${userId}, part_num, color_id, SUM(quantity)::int
        FROM inventory_parts
        WHERE set_num = ${setNum}
        GROUP BY part_num, color_id
        ON CONFLICT (user_id, part_num, color_id)
        DO UPDATE SET quantity = user_owned_parts.quantity + excluded.quantity
        RETURNING part_num, color_id, quantity
      `);

      if (result.rows.length === 0) {
        throw new NotFoundException('Set not found');
      }

      return {
        parts: result.rows.map((row) => ({
          partNum: row.part_num,
          colorId: Number(row.color_id),
          quantity: Number(row.quantity),
        })),
      };
    } catch (error) {
      if (isFkViolation(error)) {
        throw new BadRequestException('Part or color not found in catalog');
      }
      throw error;
    }
  }

  async findAll(
    userId: string,
    { page, pageSize, search, partCategoryId, colorId }: GetOwnedPartsQuery,
  ): Promise<GetOwnedPartsApiResponse> {
    const offset = (page - 1) * pageSize;
    const term = ((search as string) ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\\%_]/g, '\\$&');

    const conditions = [
      eq(userOwnedParts.userId, userId),
      gt(userOwnedParts.quantity, 0),
    ];

    if (term) {
      conditions.push(
        or(
          sql`lower(${parts.name}) LIKE ${term + '%'}`,
          sql`lower(${userOwnedParts.partNum}) LIKE ${term + '%'}`,
        )!,
      );
    }

    if (partCategoryId !== undefined) {
      conditions.push(eq(parts.partCatId, partCategoryId));
    }

    if (colorId !== undefined) {
      conditions.push(eq(userOwnedParts.colorId, colorId));
    }

    const whereClause = and(...conditions);

    const [total, ownedParts] = await Promise.all([
      this.databaseService.db
        .select({ count: count() })
        .from(userOwnedParts)
        .innerJoin(parts, eq(userOwnedParts.partNum, parts.partNum))
        .where(whereClause),
      this.databaseService.db
        .select({
          partNum: userOwnedParts.partNum,
          colorId: userOwnedParts.colorId,
          quantity: userOwnedParts.quantity,
          partName: parts.name,
          colorName: colors.name,
          colorRgb: colors.rgb,
          partCategoryId: parts.partCatId,
          partCategoryName: partCategories.name,
        })
        .from(userOwnedParts)
        .innerJoin(parts, eq(userOwnedParts.partNum, parts.partNum))
        .innerJoin(colors, eq(userOwnedParts.colorId, colors.colorId))
        .innerJoin(partCategories, eq(parts.partCatId, partCategories.id))
        .where(whereClause)
        .orderBy(asc(parts.name))
        .limit(pageSize)
        .offset(offset),
    ]);

    const totalItems = total[0].count;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize);

    return {
      data: { items: ownedParts },
      meta: {
        page,
        limit: pageSize,
        totalItems,
        totalPages,
      },
    };
  }

  async getFilters(userId: string): Promise<OwnedPartsFiltersResponse> {
    const ownedPartsFilter = and(
      eq(userOwnedParts.userId, userId),
      gt(userOwnedParts.quantity, 0),
    );

    const [colorRows, categoryRows] = await Promise.all([
      this.databaseService.db
        .selectDistinct({ colorId: userOwnedParts.colorId })
        .from(userOwnedParts)
        .where(ownedPartsFilter)
        .orderBy(asc(userOwnedParts.colorId)),
      this.databaseService.db
        .selectDistinct({ partCategoryId: parts.partCatId })
        .from(userOwnedParts)
        .innerJoin(parts, eq(userOwnedParts.partNum, parts.partNum))
        .where(ownedPartsFilter)
        .orderBy(asc(parts.partCatId)),
    ]);

    return {
      colorIds: colorRows.map((row) => row.colorId),
      partCategoryIds: categoryRows.map((row) => row.partCategoryId),
    };
  }

  async remove(
    userId: string,
    partNum: string,
    colorId: number,
  ): Promise<void> {
    const [deleted] = await this.databaseService.db
      .delete(userOwnedParts)
      .where(
        and(
          eq(userOwnedParts.userId, userId),
          eq(userOwnedParts.partNum, partNum),
          eq(userOwnedParts.colorId, colorId),
        ),
      )
      .returning({ id: userOwnedParts.id });

    if (!deleted) {
      throw new NotFoundException('Owned part not found');
    }
  }

  async update(
    userId: string,
    request: UpdateOwnedPartRequest,
  ): Promise<UpdateOwnedPartResponse> {
    const { from, to } = request;
    const sameIdentity =
      from.partNum === to.partNum && from.colorId === to.colorId;

    try {
      if (sameIdentity) {
        return await this.updateSameIdentity(userId, from, to.quantity);
      }

      return await this.updateWithColorChange(userId, from, to);
    } catch (error) {
      if (isFkViolation(error)) {
        throw new BadRequestException('Part or color not found in catalog');
      }
      throw error;
    }
  }

  private async updateSameIdentity(
    userId: string,
    from: UpdateOwnedPartRequest['from'],
    quantity: number,
  ): Promise<UpdateOwnedPartResponse> {
    const [updated] = await this.databaseService.db
      .update(userOwnedParts)
      .set({ quantity })
      .where(
        and(
          eq(userOwnedParts.userId, userId),
          eq(userOwnedParts.partNum, from.partNum),
          eq(userOwnedParts.colorId, from.colorId),
        ),
      )
      .returning({
        partNum: userOwnedParts.partNum,
        colorId: userOwnedParts.colorId,
        quantity: userOwnedParts.quantity,
      });

    if (!updated) {
      throw new NotFoundException('Owned part not found');
    }

    return { part: updated, merged: false };
  }

  private async updateWithColorChange(
    userId: string,
    from: UpdateOwnedPartRequest['from'],
    to: UpdateOwnedPartRequest['to'],
  ): Promise<UpdateOwnedPartResponse> {
    const result = await this.databaseService.db.execute<{
      part_num: string;
      color_id: number;
      quantity: number;
      merged: boolean;
    }>(sql`
      WITH target_exists AS (
        SELECT 1 AS found
        FROM user_owned_parts
        WHERE user_id = ${userId}
          AND part_num = ${to.partNum}
          AND color_id = ${to.colorId}
      ),
      deleted AS (
        DELETE FROM user_owned_parts
        WHERE user_id = ${userId}
          AND part_num = ${from.partNum}
          AND color_id = ${from.colorId}
        RETURNING 1
      ),
      upserted AS (
        INSERT INTO user_owned_parts (user_id, part_num, color_id, quantity)
        SELECT ${userId}, ${to.partNum}, ${to.colorId}, ${to.quantity}
        FROM deleted
        ON CONFLICT (user_id, part_num, color_id)
        DO UPDATE SET quantity = user_owned_parts.quantity + EXCLUDED.quantity
        RETURNING part_num, color_id, quantity
      )
      SELECT
        u.part_num,
        u.color_id,
        u.quantity,
        EXISTS (SELECT 1 FROM target_exists) AS merged
      FROM upserted u
    `);

    const row = result.rows[0];

    if (!row) {
      throw new NotFoundException('Owned part not found');
    }

    return {
      part: {
        partNum: row.part_num,
        colorId: Number(row.color_id),
        quantity: Number(row.quantity),
      },
      merged: row.merged,
    };
  }

  async removeAll(userId: string): Promise<void> {
    await this.databaseService.db
      .delete(userOwnedParts)
      .where(eq(userOwnedParts.userId, userId));
  }

  async exportCsv(userId: string): Promise<string> {
    const ownedParts = await this.databaseService.db
      .select({
        partNum: userOwnedParts.partNum,
        colorId: userOwnedParts.colorId,
        quantity: userOwnedParts.quantity,
      })
      .from(userOwnedParts)
      .where(
        and(eq(userOwnedParts.userId, userId), gt(userOwnedParts.quantity, 0)),
      )
      .orderBy(asc(userOwnedParts.partNum), asc(userOwnedParts.colorId));

    return serializeOwnedPartsCsv(ownedParts);
  }

  async mergeImport(
    userId: string,
    rows: OwnedPartCsvRow[],
  ): Promise<ImportOwnedPartsResponse> {
    if (rows.length === 0) {
      return { importedCount: 0, addedCount: 0, updatedCount: 0 };
    }

    const partNums = [...new Set(rows.map((row) => row.partNum))];
    const colorIds = [...new Set(rows.map((row) => row.colorId))];

    const foundParts: { partNum: string }[] = [];
    for (const batch of chunkValues(partNums, LOOKUP_BATCH_SIZE)) {
      const batchParts = await this.databaseService.db
        .select({ partNum: parts.partNum })
        .from(parts)
        .where(inArray(parts.partNum, batch));
      foundParts.push(...batchParts);
    }

    const foundColors: { colorId: number }[] = [];
    for (const batch of chunkValues(colorIds, LOOKUP_BATCH_SIZE)) {
      const batchColors = await this.databaseService.db
        .select({ colorId: colors.colorId })
        .from(colors)
        .where(inArray(colors.colorId, batch));
      foundColors.push(...batchColors);
    }

    const existingParts: { partNum: string; colorId: number }[] = [];
    for (const batch of chunkValues(partNums, LOOKUP_BATCH_SIZE)) {
      const batchExisting = await this.databaseService.db
        .select({
          partNum: userOwnedParts.partNum,
          colorId: userOwnedParts.colorId,
        })
        .from(userOwnedParts)
        .where(
          and(
            eq(userOwnedParts.userId, userId),
            inArray(userOwnedParts.partNum, batch),
          ),
        );
      existingParts.push(...batchExisting);
    }

    const foundPartNums = new Set(foundParts.map((part) => part.partNum));
    const foundColorIds = new Set(foundColors.map((color) => color.colorId));
    const missingPart = partNums.find((partNum) => !foundPartNums.has(partNum));
    const missingColor = colorIds.find(
      (colorId) => !foundColorIds.has(colorId),
    );

    if (missingPart !== undefined || missingColor !== undefined) {
      throw new BadRequestException('Part or color not found in catalog');
    }

    const importedKeys = new Set(
      rows.map((row) => `${row.partNum}:${row.colorId}`),
    );
    const updatedCount = existingParts.filter((part) =>
      importedKeys.has(`${part.partNum}:${part.colorId}`),
    ).length;
    const addedCount = rows.length - updatedCount;

    const payload = JSON.stringify(
      rows.map((row) => ({
        part_num: row.partNum,
        color_id: row.colorId,
        quantity: row.quantity,
      })),
    );

    try {
      await this.databaseService.db.execute(sql`
        INSERT INTO user_owned_parts (user_id, part_num, color_id, quantity)
        SELECT
          ${userId}::uuid,
          r.part_num,
          r.color_id,
          r.quantity
        FROM jsonb_to_recordset(${payload}::jsonb) AS r(
          part_num text,
          color_id integer,
          quantity integer
        )
        ON CONFLICT (user_id, part_num, color_id)
        DO UPDATE SET quantity = user_owned_parts.quantity + excluded.quantity
      `);
    } catch (error) {
      if (isFkViolation(error)) {
        throw new BadRequestException('Part or color not found in catalog');
      }
      if (isNumericOverflow(error)) {
        throw new BadRequestException(
          'Imported quantity exceeds the maximum allowed',
        );
      }
      throw error;
    }

    return {
      importedCount: rows.length,
      addedCount,
      updatedCount,
    };
  }
}
