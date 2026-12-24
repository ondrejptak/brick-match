import { BadRequestException } from '@nestjs/common';
import { parseOwnedPartsCsv, serializeOwnedPartsCsv } from './owned-parts-csv';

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

describe('parseOwnedPartsCsv', () => {
  it('parses a BrickMatch Part,Color,Quantity file', () => {
    expect(
      parseOwnedPartsCsv('Part,Color,Quantity\n3001,4,12\n3003,1,4'),
    ).toEqual([
      { partNum: '3001', colorId: 4, quantity: 12 },
      { partNum: '3003', colorId: 1, quantity: 4 },
    ]);
  });

  it('parses a Rebrickable file and ignores Is Spare', () => {
    expect(
      parseOwnedPartsCsv(
        'Part,Color,Quantity,Is Spare\n3001,4,12,False\n3003,1,4,True',
      ),
    ).toEqual([
      { partNum: '3001', colorId: 4, quantity: 12 },
      { partNum: '3003', colorId: 1, quantity: 4 },
    ]);
  });

  it('looks up required columns by header name', () => {
    expect(parseOwnedPartsCsv('Quantity,Color,Part\n12,4,3001')).toEqual([
      { partNum: '3001', colorId: 4, quantity: 12 },
    ]);
  });

  it('sums duplicate part and color rows, including spare and non-spare', () => {
    expect(
      parseOwnedPartsCsv(
        'Part,Color,Quantity,Is Spare\n3001,4,2,False\n3001,4,3,True',
      ),
    ).toEqual([{ partNum: '3001', colorId: 4, quantity: 5 }]);
  });

  it('accepts quoted CSV fields', () => {
    expect(parseOwnedPartsCsv('Part,Color,Quantity\n"3001",4,12')).toEqual([
      { partNum: '3001', colorId: 4, quantity: 12 },
    ]);
  });

  it('returns no rows for a header-only file', () => {
    expect(parseOwnedPartsCsv('Part,Color,Quantity')).toEqual([]);
  });

  it('rejects a file missing a required column', () => {
    expect(() => parseOwnedPartsCsv('Part,Quantity\n3001,12')).toThrow(
      BadRequestException,
    );
  });

  it('rejects an Element,Quantity file', () => {
    expect(() => parseOwnedPartsCsv('Element,Quantity\n30101,100')).toThrow(
      BadRequestException,
    );
  });

  it('rejects an invalid quantity', () => {
    expect(() => parseOwnedPartsCsv('Part,Color,Quantity\n3001,4,0')).toThrow(
      BadRequestException,
    );
  });

  it('rejects a quantity above the PostgreSQL integer range', () => {
    expect(() =>
      parseOwnedPartsCsv('Part,Color,Quantity\n3001,4,2147483648'),
    ).toThrow(BadRequestException);
  });

  it('rejects a color above the PostgreSQL integer range', () => {
    expect(() =>
      parseOwnedPartsCsv('Part,Color,Quantity\n3001,2147483648,1'),
    ).toThrow(BadRequestException);
  });

  it('rejects duplicate rows whose summed quantity overflows', () => {
    expect(() =>
      parseOwnedPartsCsv(
        'Part,Color,Quantity\n3001,4,2000000000\n3001,4,2000000000',
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects unreadable CSV', () => {
    expect(() => parseOwnedPartsCsv('Part,Color,Quantity\n"3001,4,12')).toThrow(
      BadRequestException,
    );
  });
});
