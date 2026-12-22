export type OwnedPartCsvRow = {
  partNum: string;
  colorId: number;
  quantity: number;
};

export function serializeOwnedPartsCsv(parts: OwnedPartCsvRow[]): string {
  return [
    'Part,Color,Quantity',
    ...parts.map((part) => `${part.partNum},${part.colorId},${part.quantity}`),
  ].join('\n');
}
