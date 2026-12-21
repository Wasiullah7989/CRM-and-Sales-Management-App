import { BadRequestException } from '@nestjs/common';
import {
  DealStage,
  LeadStatus,
  Role,
  TaskStatus,
} from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DashboardService } from './dashboard.service.js';

describe('DashboardService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const adminId = '00000000-0000-4000-8000-000000000002';
  const rep: AuthUser = {
    id: repId,
    email: 'rep@example.test',
    firstName: 'Sales',
    lastName: 'Rep',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const admin: AuthUser = { ...rep, id: adminId, role: Role.ADMIN };

  const leadCount = vi.fn();
  const leadGroupBy = vi.fn();
  const dealCount = vi.fn();
  const dealAggregate = vi.fn();
  const dealGroupBy = vi.fn();
  const taskCount = vi.fn();
  const taskGroupBy = vi.fn();
  const userFindMany = vi.fn();
  const service = new DashboardService({
    lead: { count: leadCount, groupBy: leadGroupBy },
    deal: { count: dealCount, aggregate: dealAggregate, groupBy: dealGroupBy },
    task: { count: taskCount, groupBy: taskGroupBy },
    user: { findMany: userFindMany },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-20T12:00:00.000Z'));
    vi.clearAllMocks();
    leadCount.mockResolvedValue(0);
    leadGroupBy.mockResolvedValue([]);
    dealCount.mockResolvedValue(0);
    dealAggregate.mockResolvedValue({ _sum: { value: null } });
    dealGroupBy.mockResolvedValue([]);
    taskCount.mockResolvedValue(0);
    taskGroupBy.mockResolvedValue([]);
    userFindMany.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('scopes rep metrics to their records and counts won value on transition date', async () => {
    leadCount.mockResolvedValue(2);
    leadGroupBy.mockResolvedValue([
      { status: LeadStatus.NEW, _count: { _all: 1 } },
      { status: LeadStatus.QUALIFIED, _count: { _all: 1 } },
    ]);

    const result = await service.getDashboard(
      { from: '2026-04-01', to: '2026-04-30' },
      rep,
    );

    expect(result.leads).toEqual({
      total: 2,
      byStatus: {
        [LeadStatus.NEW]: 1,
        [LeadStatus.CONTACTED]: 0,
        [LeadStatus.QUALIFIED]: 1,
        [LeadStatus.CONVERTED]: 0,
        [LeadStatus.LOST]: 0,
      },
      inRange: {
        total: 2,
        byStatus: {
          [LeadStatus.NEW]: 1,
          [LeadStatus.CONTACTED]: 0,
          [LeadStatus.QUALIFIED]: 1,
          [LeadStatus.CONVERTED]: 0,
          [LeadStatus.LOST]: 0,
        },
      },
    });
    expect(leadCount).toHaveBeenCalledWith({
      where: { archivedAt: null, ownerId: repId },
    });
    expect(leadGroupBy).toHaveBeenNthCalledWith(2, {
      by: ['status'],
      where: {
        archivedAt: null,
        ownerId: repId,
        createdAt: {
          gte: new Date('2026-04-01T00:00:00.000Z'),
          lt: new Date('2026-05-01T00:00:00.000Z'),
        },
      },
      _count: { _all: true },
    });
    expect(dealAggregate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          stage: DealStage.WON,
          ownerId: repId,
          stageHistory: {
            some: {
              toStage: DealStage.WON,
              changedAt: {
                gte: new Date('2026-04-01T00:00:00.000Z'),
                lt: new Date('2026-05-01T00:00:00.000Z'),
              },
            },
          },
        }),
      }),
    );
    expect(taskCount).toHaveBeenNthCalledWith(1, {
      where: { assigneeId: repId, status: TaskStatus.PENDING },
    });
    expect(taskCount).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          assigneeId: repId,
          status: TaskStatus.PENDING,
          dueAt: { lt: new Date('2026-04-20T12:00:00.000Z') },
        }),
      }),
    );
    expect(userFindMany).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty('perRep');
  });

  it('returns current and in-range deal counts by stage scoped to the representative', async () => {
    dealGroupBy
      .mockResolvedValueOnce([
        {
          stage: DealStage.PROPOSAL,
          _count: { _all: 2 },
          _sum: { value: '2500.50' },
        },
      ])
      .mockResolvedValueOnce([
        {
          stage: DealStage.PROPOSAL,
          _count: { _all: 1 },
          _sum: { value: '1250.25' },
        },
      ]);

    const result = await service.getDashboard({}, rep);

    expect(dealGroupBy).toHaveBeenCalledWith({
      by: ['stage'],
      where: { archivedAt: null, ownerId: repId },
      _count: { _all: true },
      _sum: { value: true },
    });
    expect(dealGroupBy).toHaveBeenNthCalledWith(2, {
      by: ['stage'],
      where: {
        archivedAt: null,
        ownerId: repId,
        createdAt: {
          gte: new Date('2026-03-22T00:00:00.000Z'),
          lt: new Date('2026-04-21T00:00:00.000Z'),
        },
      },
      _count: { _all: true },
      _sum: { value: true },
    });
    expect(result.deals.byStage).toEqual([
      { stage: DealStage.NEW_OPPORTUNITY, count: 0, value: 0 },
      { stage: DealStage.IN_DISCUSSION, count: 0, value: 0 },
      { stage: DealStage.PROPOSAL, count: 2, value: 2500.5 },
      { stage: DealStage.NEGOTIATION, count: 0, value: 0 },
      { stage: DealStage.WON, count: 0, value: 0 },
      { stage: DealStage.LOST, count: 0, value: 0 },
    ]);
    expect(result.deals.inRange.byStage).toEqual([
      { stage: DealStage.NEW_OPPORTUNITY, count: 0, value: 0 },
      { stage: DealStage.IN_DISCUSSION, count: 0, value: 0 },
      { stage: DealStage.PROPOSAL, count: 1, value: 1250.25 },
      { stage: DealStage.NEGOTIATION, count: 0, value: 0 },
      { stage: DealStage.WON, count: 0, value: 0 },
      { stage: DealStage.LOST, count: 0, value: 0 },
    ]);
  });

  it('defaults to the last 30 UTC calendar dates and includes admin rep summaries', async () => {
    leadCount.mockResolvedValue(1);
    leadGroupBy
      .mockResolvedValueOnce([{ status: LeadStatus.NEW, _count: { _all: 1 } }])
      .mockResolvedValueOnce([
        { status: LeadStatus.QUALIFIED, _count: { _all: 2 } },
      ])
      .mockResolvedValueOnce([
        {
          ownerId: repId,
          status: LeadStatus.NEW,
          _count: { _all: 1 },
        },
      ]);
    dealCount.mockResolvedValue(1);
    dealAggregate
      .mockResolvedValueOnce({ _sum: { value: '1250.50' } })
      .mockResolvedValueOnce({ _sum: { value: '900' } });
    dealGroupBy
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ownerId: repId,
          _count: { _all: 1 },
          _sum: { value: '1250.50' },
        },
      ])
      .mockResolvedValueOnce([
        {
          ownerId: repId,
          _count: { _all: 1 },
          _sum: { value: '900' },
        },
      ]);
    taskGroupBy
      .mockResolvedValueOnce([{ assigneeId: repId, _count: { _all: 2 } }])
      .mockResolvedValueOnce([{ assigneeId: repId, _count: { _all: 1 } }]);
    userFindMany.mockResolvedValue([
      {
        id: repId,
        email: rep.email,
        firstName: rep.firstName,
        lastName: rep.lastName,
        isActive: true,
      },
    ]);

    const result = await service.getDashboard({}, admin);

    expect(result.dateRange).toEqual({ from: '2026-03-22', to: '2026-04-20' });
    expect(result.leads.inRange).toEqual({
      total: 2,
      byStatus: {
        [LeadStatus.NEW]: 0,
        [LeadStatus.CONTACTED]: 0,
        [LeadStatus.QUALIFIED]: 2,
        [LeadStatus.CONVERTED]: 0,
        [LeadStatus.LOST]: 0,
      },
    });
    expect(result.deals).toEqual({
      byStage: [
        { stage: DealStage.NEW_OPPORTUNITY, count: 0, value: 0 },
        { stage: DealStage.IN_DISCUSSION, count: 0, value: 0 },
        { stage: DealStage.PROPOSAL, count: 0, value: 0 },
        { stage: DealStage.NEGOTIATION, count: 0, value: 0 },
        { stage: DealStage.WON, count: 0, value: 0 },
        { stage: DealStage.LOST, count: 0, value: 0 },
      ],
      inRange: {
        byStage: [
          { stage: DealStage.NEW_OPPORTUNITY, count: 0, value: 0 },
          { stage: DealStage.IN_DISCUSSION, count: 0, value: 0 },
          { stage: DealStage.PROPOSAL, count: 0, value: 0 },
          { stage: DealStage.NEGOTIATION, count: 0, value: 0 },
          { stage: DealStage.WON, count: 0, value: 0 },
          { stage: DealStage.LOST, count: 0, value: 0 },
        ],
      },
      openCount: 1,
      openPipelineValue: 1250.5,
      wonValueInRange: 900,
    });
    expect(result).toHaveProperty('perRep', [
      {
        user: {
          id: repId,
          email: rep.email,
          firstName: rep.firstName,
          lastName: rep.lastName,
          isActive: true,
        },
        leads: {
          total: 1,
          byStatus: {
            [LeadStatus.NEW]: 1,
            [LeadStatus.CONTACTED]: 0,
            [LeadStatus.QUALIFIED]: 0,
            [LeadStatus.CONVERTED]: 0,
            [LeadStatus.LOST]: 0,
          },
        },
        deals: {
          openCount: 1,
          openPipelineValue: 1250.5,
          wonValueInRange: 900,
        },
        tasks: { pendingCount: 2, overdueCount: 1 },
      },
    ]);
  });

  it.each([
    [{ from: '2026-04-01' }],
    [{ to: '2026-04-30' }],
    [{ from: '2026-02-30', to: '2026-03-01' }],
    [{ from: '2026-04-02', to: '2026-04-01' }],
  ])('rejects invalid date ranges: %o', async (query) => {
    await expect(service.getDashboard(query, rep)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
