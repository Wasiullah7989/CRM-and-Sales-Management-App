import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DealStage, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListDealsQueryDto } from './dto/list-deals-query.dto.js';
import { DealsService } from './deals.service.js';

describe('DealsService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const dealId = '00000000-0000-4000-8000-000000000101';
  const now = new Date('2026-01-01T00:00:00.000Z');
  const rep: AuthUser = {
    id: repId,
    email: 'rep@example.test',
    firstName: 'Sales',
    lastName: 'Rep',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const createDeal = vi.fn();
  const findLead = vi.fn();
  const findCompany = vi.fn();
  const findMany = vi.fn();
  const count = vi.fn();
  const createHistory = vi.fn();
  const transactionClient = {
    deal: { findFirst, updateMany, findUniqueOrThrow, create: createDeal },
    dealStageHistory: { create: createHistory },
  };
  const transaction = vi.fn(
    async (callback: (client: typeof transactionClient) => Promise<unknown>) =>
      callback(transactionClient),
  );
  const service = new DealsService({
    $transaction: transaction,
    deal: { findMany, count },
    lead: { findFirst: findLead },
    company: { findFirst: findCompany },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a deal and its initial history entry in one transaction', async () => {
    const createdDeal = { id: dealId, stageHistory: [] };
    findLead.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000301',
      ownerId: repId,
      companyId: null,
      contactId: null,
    });
    findCompany.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000401',
    });
    createDeal.mockResolvedValue({ id: dealId });
    createHistory.mockResolvedValue({});
    findUniqueOrThrow.mockResolvedValue(createdDeal);

    await expect(
      service.create(
        {
          title: 'New sales opportunity',
          leadId: '00000000-0000-4000-8000-000000000301',
          companyId: '00000000-0000-4000-8000-000000000401',
        },
        rep,
      ),
    ).resolves.toBe(createdDeal);

    expect(createDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ownerId: repId,
          companyId: '00000000-0000-4000-8000-000000000401',
          contactId: null,
        }),
      }),
    );
    expect(createDeal.mock.calls[0][0].data).not.toHaveProperty('stage');
    expect(createHistory).toHaveBeenCalledWith({
      data: {
        dealId,
        fromStage: null,
        toStage: DealStage.NEW_OPPORTUNITY,
        changedById: repId,
      },
    });
  });

  it('filters deal lists by stage and representative ownership', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);

    await service.list(
      Object.assign(new ListDealsQueryDto(), {
        stage: DealStage.PROPOSAL,
        page: 2,
        pageSize: 10,
      }),
      rep,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          archivedAt: null,
          ownerId: repId,
          stage: DealStage.PROPOSAL,
        },
        skip: 10,
        take: 10,
      }),
    );
  });

  it('moves a new deal directly to won and records history atomically', async () => {
    const updatedDeal = { id: dealId, stage: DealStage.WON, stageHistory: [] };
    findFirst
      .mockResolvedValueOnce({
        id: dealId,
        stage: DealStage.NEW_OPPORTUNITY,
      })
      .mockResolvedValueOnce(updatedDeal);
    updateMany.mockResolvedValue({ count: 1 });
    createHistory.mockResolvedValue({});

    await expect(
      service.changeStage(dealId, { stage: DealStage.WON }, rep),
    ).resolves.toBe(updatedDeal);

    expect(transaction).toHaveBeenCalledOnce();
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: dealId,
        archivedAt: null,
        ownerId: repId,
        stage: DealStage.NEW_OPPORTUNITY,
      },
      data: { stage: DealStage.WON },
    });
    expect(createHistory).toHaveBeenCalledWith({
      data: {
        dealId,
        fromStage: DealStage.NEW_OPPORTUNITY,
        toStage: DealStage.WON,
        changedById: repId,
      },
    });
  });

  it('rejects backward movement and keeps terminal stages immutable', async () => {
    findFirst.mockResolvedValue({
      id: dealId,
      stage: DealStage.PROPOSAL,
    });
    await expect(
      service.changeStage(dealId, { stage: DealStage.IN_DISCUSSION }, rep),
    ).rejects.toBeInstanceOf(BadRequestException);

    findFirst.mockResolvedValue({ id: dealId, stage: DealStage.WON });
    await expect(
      service.changeStage(dealId, { stage: DealStage.NEGOTIATION }, rep),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMany).not.toHaveBeenCalled();
    expect(createHistory).not.toHaveBeenCalled();
  });

  it('returns 404 for deals outside the representative ownership scope', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.changeStage(dealId, { stage: DealStage.WON }, rep),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('reports a concurrent stage update without writing history', async () => {
    findFirst.mockResolvedValue({
      id: dealId,
      stage: DealStage.NEW_OPPORTUNITY,
    });
    updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.changeStage(dealId, { stage: DealStage.WON }, rep),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(createHistory).not.toHaveBeenCalled();
  });
});
