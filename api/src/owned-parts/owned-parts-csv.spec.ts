import { serializeOwnedPartsCsv } from './owned-parts-csv';

describe('serializeOwnedPartsCsv', () => {
  it('returns only the header for an empty collection', () => {
    expect(serializeOwnedPartsCsv([])).toBe('Part,Color,Quantity');
  });

  it('serializes owned part rows under the header', () => {
    expect(
      serializeOwnedPartsCsv([
        { partNum: '3001', colorId: 4, quantity: 12 },
        { partNum: '3003', colorId: 1, quantity: 4 },
      ]),
    ).toBe('Part,Color,Quantity\n3001,4,12\n3003,1,4');
  });

  it('always starts with the Part,Color,Quantity header', () => {
    const csv = serializeOwnedPartsCsv([
      { partNum: '3001', colorId: 0, quantity: 1 },
    ]);

    expect(csv.split('\n')[0]).toBe('Part,Color,Quantity');
  });
});
