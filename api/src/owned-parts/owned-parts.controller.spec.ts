import { UpdateOwnedPartRequestSchema } from '@brick-match/shared-types';
import { Test, TestingModule } from '@nestjs/testing';
import { type Response } from 'express';
import { OwnedPartsController } from './owned-parts.controller';
import { OwnedPartsService } from './owned-parts.service';

describe('OwnedPartsController', () => {
  let controller: OwnedPartsController;
  let ownedPartsService: {
    create: jest.Mock;
    addSet: jest.Mock;
    findAll: jest.Mock;
    getFilters: jest.Mock;
    remove: jest.Mock;
    update: jest.Mock;
    removeAll: jest.Mock;
    exportCsv: jest.Mock;
    mergeImport: jest.Mock;
  };

  const userId = '11111111-1111-1111-1111-111111111111';

  beforeEach(async () => {
    ownedPartsService = {
      create: jest.fn(),
      addSet: jest.fn(),
      findAll: jest.fn(),
      getFilters: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
      removeAll: jest.fn(),
      exportCsv: jest.fn(),
      mergeImport: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OwnedPartsController],
      providers: [
        {
          provide: OwnedPartsService,
          useValue: ownedPartsService,
        },
      ],
    }).compile();

    controller = module.get<OwnedPartsController>(OwnedPartsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should add all parts from a set', async () => {
    const request = { setNum: '6030-1' };
    const mockResponse = {
      parts: [
        { partNum: '3001', colorId: 1, quantity: 5 },
        { partNum: '3003', colorId: 15, quantity: 2 },
      ],
    };
    ownedPartsService.addSet.mockResolvedValue(mockResponse);

    const result = await controller.addSet(userId, request);

    expect(ownedPartsService.addSet).toHaveBeenCalledWith(userId, {
      setNum: '6030-1',
    });
    expect(result).toEqual({
      data: mockResponse,
      meta: {},
    });
  });

  it('should create an owned part', async () => {
    const request = {
      partNum: '3001',
      colorId: 1,
      quantity: 4,
    };
    ownedPartsService.create.mockResolvedValue(request);

    const result = await controller.create(userId, request);

    expect(ownedPartsService.create).toHaveBeenCalledWith(userId, request);
    expect(result).toEqual({
      data: request,
      meta: {},
    });
  });

  it('should list owned parts', async () => {
    const query = {
      page: 1,
      pageSize: 50,
      search: 'brick',
    };
    const mockResponse = {
      data: {
        items: [
          {
            partNum: '3001',
            colorId: 0,
            quantity: 4,
            partName: 'Brick 2 x 4',
            colorName: 'Black',
            colorRgb: '05131D',
            partCategoryId: 11,
            partCategoryName: 'Bricks',
          },
        ],
      },
      meta: {
        page: 1,
        limit: 50,
        totalItems: 1,
        totalPages: 1,
      },
    };
    ownedPartsService.findAll.mockResolvedValue(mockResponse);

    const result = await controller.findAll(userId, query);

    expect(ownedPartsService.findAll).toHaveBeenCalledWith(userId, query);
    expect(result).toEqual(mockResponse);
  });

  it('should return owned color and category filter ids', async () => {
    const mockResponse = {
      colorIds: [0, 4],
      partCategoryIds: [11],
    };
    ownedPartsService.getFilters.mockResolvedValue(mockResponse);

    const result = await controller.getFilters(userId);

    expect(ownedPartsService.getFilters).toHaveBeenCalledWith(userId);
    expect(result).toEqual({
      data: mockResponse,
      meta: {},
    });
  });

  it('should remove an owned part', async () => {
    const query = {
      partNum: '03231pr0001',
      colorId: 0,
    };
    ownedPartsService.remove.mockResolvedValue(undefined);

    await expect(controller.remove(userId, query)).resolves.toBeUndefined();

    expect(ownedPartsService.remove).toHaveBeenCalledWith(
      userId,
      '03231pr0001',
      0,
    );
  });

  it('should update an owned part', async () => {
    const request = {
      from: { partNum: '3001', colorId: 0 },
      to: { partNum: '3001', colorId: 14, quantity: 1 },
    };
    const mockResponse = {
      part: { partNum: '3001', colorId: 14, quantity: 5 },
      merged: true,
    };
    ownedPartsService.update.mockResolvedValue(mockResponse);

    const result = await controller.update(userId, request);

    expect(ownedPartsService.update).toHaveBeenCalledWith(userId, request);
    expect(result).toEqual({
      data: mockResponse,
      meta: {},
    });
  });

  it('should reject partNum change in update request schema', () => {
    const result = UpdateOwnedPartRequestSchema.safeParse({
      from: { partNum: '3001', colorId: 0 },
      to: { partNum: '3003', colorId: 1, quantity: 1 },
    });

    expect(result.success).toBe(false);
  });

  describe('removeAll', () => {
    it('should remove all owned parts', async () => {
      ownedPartsService.removeAll.mockResolvedValue(undefined);

      await expect(controller.removeAll(userId)).resolves.toBeUndefined();

      expect(ownedPartsService.removeAll).toHaveBeenCalledWith(userId);
      expect(ownedPartsService.removeAll).toHaveBeenCalledTimes(1);
    });
  });

  it('sets CSV headers and sends service output', async () => {
    ownedPartsService.exportCsv.mockResolvedValue(
      'Part,Color,Quantity\n3001,4,12',
    );
    const res = { set: jest.fn(), send: jest.fn() };

    await controller.exportCsv(userId, res as unknown as Response);

    expect(ownedPartsService.exportCsv).toHaveBeenCalledWith(userId);
    expect(res.set).toHaveBeenCalledWith({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="owned-parts.csv"',
    });
    expect(res.send).toHaveBeenCalledWith('Part,Color,Quantity\n3001,4,12');
  });

  it('parses the CSV and merges it for the current user', async () => {
    const mockResponse = {
      importedCount: 1,
      addedCount: 1,
      updatedCount: 0,
    };
    ownedPartsService.mergeImport.mockResolvedValue(mockResponse);

    const result = await controller.importCsv(userId, {
      csv: 'Part,Color,Quantity\n3001,4,12',
    });

    expect(ownedPartsService.mergeImport).toHaveBeenCalledWith(userId, [
      { partNum: '3001', colorId: 4, quantity: 12 },
    ]);
    expect(result).toEqual({
      data: mockResponse,
      meta: {},
    });
  });
});
