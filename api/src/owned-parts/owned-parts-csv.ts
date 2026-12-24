import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

export type OwnedPartCsvRow = {
  partNum: string;
  colorId: number;
  quantity: number;
};

const REQUIRED_COLUMNS = ['Part', 'Color', 'Quantity'] as const;
const PG_INT_MAX = 2_147_483_647;

type CsvRecord = Record<string, string | undefined>;

export function serializeOwnedPartsCsv(parts: OwnedPartCsvRow[]): string {
  return [
    'Part,Color,Quantity',
    ...parts.map((part) => `${part.partNum},${part.colorId},${part.quantity}`),
  ].join('\n');
}

export function parseOwnedPartsCsv(csv: string): OwnedPartCsvRow[] {
  if (csv.trim().length === 0) {
    throw new BadRequestException(
      'CSV is missing required columns: Part, Color, Quantity',
    );
  }

  let records: CsvRecord[];
  try {
    records = parse(csv, {
      bom: true,
      columns: (header: string[]) => {
        const columns = header.map((column) => column.trim());
        const missing = REQUIRED_COLUMNS.filter(
          (column) => !columns.includes(column),
        );
        if (missing.length > 0) {
          throw new BadRequestException(
            'CSV is missing required columns: Part, Color, Quantity',
          );
        }
        return columns;
      },
      skip_empty_lines: true,
      trim: true,
    });
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException('CSV could not be parsed');
  }

  const summed = new Map<string, OwnedPartCsvRow>();

  for (const [index, record] of records.entries()) {
    const rowNumber = index + 2;
    const partNum = record.Part?.trim() ?? '';
    const colorId = parseIntegerField(record.Color, 'Color', rowNumber);
    const quantity = parseIntegerField(record.Quantity, 'Quantity', rowNumber);

    if (partNum.length === 0) {
      throw new BadRequestException(`CSV row ${rowNumber} has an empty Part`);
    }
    if (colorId < -1 || colorId > PG_INT_MAX) {
      throw new BadRequestException(
        `CSV row ${rowNumber} has an invalid Color`,
      );
    }
    if (quantity <= 0 || quantity > PG_INT_MAX) {
      throw new BadRequestException(
        `CSV row ${rowNumber} has an invalid Quantity`,
      );
    }

    const key = `${partNum}:${colorId}`;
    const existing = summed.get(key);
    if (existing) {
      const nextQuantity = existing.quantity + quantity;
      if (nextQuantity > PG_INT_MAX) {
        throw new BadRequestException(
          `CSV row ${rowNumber} has an invalid Quantity`,
        );
      }
      existing.quantity = nextQuantity;
    } else {
      summed.set(key, { partNum, colorId, quantity });
    }
  }

  return [...summed.values()];
}

function parseIntegerField(
  value: string | undefined,
  field: 'Color' | 'Quantity',
  rowNumber: number,
): number {
  if (value === undefined || value.trim().length === 0) {
    throw new BadRequestException(
      `CSV row ${rowNumber} has an invalid ${field}`,
    );
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    throw new BadRequestException(
      `CSV row ${rowNumber} has an invalid ${field}`,
    );
  }

  return parsed;
}
