import { BadRequestException, Injectable } from '@nestjs/common';
import {
  DealStage,
  LeadStatus,
  Prisma,
  Role,
  TaskStatus,
} from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DashboardQueryDto } from './dto/dashboard-query.dto.js';

type LeadStatusCounts = Record<LeadStatus, number>;

type SalesRep = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

const dealStageOrder: DealStage[] = [
  DealStage.NEW_OPPORTUNITY,
  DealStage.IN_DISCUSSION,
  DealStage.PROPOSAL,
  DealStage.NEGOTIATION,
  DealStage.WON,
  DealStage.LOST,
];

function emptyStatusCounts(): LeadStatusCounts {
  return {
    [LeadStatus.NEW]: 0,
    [LeadStatus.CONTACTED]: 0,
    [LeadStatus.QUALIFIED]: 0,
    [LeadStatus.CONVERTED]: 0,
    [LeadStatus.LOST]: 0,
  };
}

function decimalToNumber(value: { toString(): string } | null | undefined) {
  return value ? Number(value.toString()) : 0;
}

function mapDealStageGroups(
  groups: Array<{
    stage: DealStage;
    _count: { _all: number };
    _sum: { value: { toString(): string } | null };
  }>,
) {
  const metrics = new Map(
    groups.map((group) => [
      group.stage,
      {
        count: group._count._all,
        value: decimalToNumber(group._sum.value),
      },
    ]),
  );
  return dealStageOrder.map((stage) => ({
    stage,
    count: metrics.get(stage)?.count ?? 0,
    value: metrics.get(stage)?.value ?? 0,
  }));
}

function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(query: DashboardQueryDto, user: AuthUser) {
    const now = new Date();
    const range = this.resolveDateRange(query, now);
    const leadWhere: Prisma.LeadWhereInput = {
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const openDealWhere: Prisma.DealWhereInput = {
      archivedAt: null,
      stage: { notIn: [DealStage.WON, DealStage.LOST] },
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const allDealWhere: Prisma.DealWhereInput = {
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const leadsCreatedInRangeWhere: Prisma.LeadWhereInput = {
      ...leadWhere,
      createdAt: { gte: range.from, lt: range.toExclusive },
    };
    const dealsCreatedInRangeWhere: Prisma.DealWhereInput = {
      ...allDealWhere,
      createdAt: { gte: range.from, lt: range.toExclusive },
    };
    const wonDealWhere: Prisma.DealWhereInput = {
      archivedAt: null,
      stage: DealStage.WON,
      stageHistory: {
        some: {
          toStage: DealStage.WON,
          changedAt: { gte: range.from, lt: range.toExclusive },
        },
      },
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const taskScope: Prisma.TaskWhereInput =
      user.role === Role.SALES_REP ? { assigneeId: user.id } : {};

    const [
      leadTotal,
      leadStatusGroups,
      leadStatusGroupsInRange,
      dealStageGroups,
      dealStageGroupsInRange,
      openDealCount,
      openDealAggregate,
      wonDealAggregate,
      pendingTaskCount,
      overdueTaskCount,
    ] = await Promise.all([
      this.prisma.lead.count({ where: leadWhere }),
      this.prisma.lead.groupBy({
        by: ['status'],
        where: leadWhere,
        _count: { _all: true },
      }),
      this.prisma.lead.groupBy({
        by: ['status'],
        where: leadsCreatedInRangeWhere,
        _count: { _all: true },
      }),
      this.prisma.deal.groupBy({
        by: ['stage'],
        where: allDealWhere,
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.deal.groupBy({
        by: ['stage'],
        where: dealsCreatedInRangeWhere,
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.deal.count({ where: openDealWhere }),
      this.prisma.deal.aggregate({
        where: openDealWhere,
        _sum: { value: true },
      }),
      this.prisma.deal.aggregate({
        where: wonDealWhere,
        _sum: { value: true },
      }),
      this.prisma.task.count({
        where: { ...taskScope, status: TaskStatus.PENDING },
      }),
      this.prisma.task.count({
        where: {
          ...taskScope,
          status: TaskStatus.PENDING,
          dueAt: { lt: now },
        },
      }),
    ]);

    const leadStatusCounts = emptyStatusCounts();
    for (const group of leadStatusGroups) {
      leadStatusCounts[group.status] = group._count._all;
    }

    const leadStatusCountsInRange = emptyStatusCounts();
    for (const group of leadStatusGroupsInRange) {
      leadStatusCountsInRange[group.status] = group._count._all;
    }
    const leadsInRangeTotal = Object.values(leadStatusCountsInRange).reduce(
      (total, count) => total + count,
      0,
    );

    const response = {
      dateRange: { from: range.fromDate, to: range.toDate },
      leads: {
        total: leadTotal,
        byStatus: leadStatusCounts,
        inRange: {
          total: leadsInRangeTotal,
          byStatus: leadStatusCountsInRange,
        },
      },
      deals: {
        byStage: mapDealStageGroups(dealStageGroups),
        inRange: { byStage: mapDealStageGroups(dealStageGroupsInRange) },
        openCount: openDealCount,
        openPipelineValue: decimalToNumber(openDealAggregate._sum.value),
        wonValueInRange: decimalToNumber(wonDealAggregate._sum.value),
      },
      tasks: { pendingCount: pendingTaskCount, overdueCount: overdueTaskCount },
    };

    if (user.role !== Role.ADMIN) return response;

    const reps = await this.prisma.user.findMany({
      where: { role: Role.SALES_REP },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
    });
    const repIds = reps.map((rep) => rep.id);
    const ownerFilter = { in: repIds };
    const [
      leadGroups,
      openDealGroups,
      wonDealGroups,
      pendingTaskGroups,
      overdueTaskGroups,
    ] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['ownerId', 'status'],
        where: { archivedAt: null, ownerId: ownerFilter },
        _count: { _all: true },
      }),
      this.prisma.deal.groupBy({
        by: ['ownerId'],
        where: { ...openDealWhere, ownerId: ownerFilter },
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.deal.groupBy({
        by: ['ownerId'],
        where: { ...wonDealWhere, ownerId: ownerFilter },
        _count: { _all: true },
        _sum: { value: true },
      }),
      this.prisma.task.groupBy({
        by: ['assigneeId'],
        where: {
          assigneeId: ownerFilter,
          status: TaskStatus.PENDING,
        },
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['assigneeId'],
        where: {
          assigneeId: ownerFilter,
          status: TaskStatus.PENDING,
          dueAt: { lt: now },
        },
        _count: { _all: true },
      }),
    ]);

    const leadsByRep = new Map<string, LeadStatusCounts>();
    for (const rep of reps) leadsByRep.set(rep.id, emptyStatusCounts());
    for (const group of leadGroups) {
      const counts = leadsByRep.get(group.ownerId);
      if (counts) counts[group.status] = group._count._all;
    }
    const openDealsByRep = new Map(
      openDealGroups.map((group) => [
        group.ownerId,
        {
          count: group._count._all,
          value: decimalToNumber(group._sum.value),
        },
      ]),
    );
    const wonValueByRep = new Map(
      wonDealGroups.map((group) => [
        group.ownerId,
        decimalToNumber(group._sum.value),
      ]),
    );
    const pendingTasksByRep = new Map(
      pendingTaskGroups.map((group) => [group.assigneeId, group._count._all]),
    );
    const overdueTasksByRep = new Map(
      overdueTaskGroups.map((group) => [group.assigneeId, group._count._all]),
    );

    return {
      ...response,
      perRep: reps.map((rep: SalesRep) => {
        const byStatus = leadsByRep.get(rep.id) ?? emptyStatusCounts();
        return {
          user: rep,
          leads: {
            total: Object.values(byStatus).reduce(
              (total, count) => total + count,
              0,
            ),
            byStatus,
          },
          deals: {
            openCount: openDealsByRep.get(rep.id)?.count ?? 0,
            openPipelineValue: openDealsByRep.get(rep.id)?.value ?? 0,
            wonValueInRange: wonValueByRep.get(rep.id) ?? 0,
          },
          tasks: {
            pendingCount: pendingTasksByRep.get(rep.id) ?? 0,
            overdueCount: overdueTasksByRep.get(rep.id) ?? 0,
          },
        };
      }),
    };
  }

  private resolveDateRange(
    query: DashboardQueryDto,
    now: Date,
  ): { from: Date; toExclusive: Date; fromDate: string; toDate: string } {
    if (Boolean(query.from) !== Boolean(query.to)) {
      throw new BadRequestException(
        'Provide both from and to dates for a custom range.',
      );
    }

    if (!query.from || !query.to) {
      const today = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
      );
      const from = new Date(today);
      from.setUTCDate(from.getUTCDate() - 29);
      const toExclusive = new Date(today);
      toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
      return {
        from,
        toExclusive,
        fromDate: dateOnly(from),
        toDate: dateOnly(today),
      };
    }

    const from = this.parseDate(query.from, 'from');
    const to = this.parseDate(query.to, 'to');
    if (from > to) {
      throw new BadRequestException(
        'The from date must be on or before the to date.',
      );
    }
    const toExclusive = new Date(to);
    toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
    return {
      from,
      toExclusive,
      fromDate: query.from,
      toDate: query.to,
    };
  }

  private parseDate(value: string, field: string): Date {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || dateOnly(date) !== value) {
      throw new BadRequestException(
        `The ${field} date must be a valid calendar date in YYYY-MM-DD format.`,
      );
    }
    return date;
  }
}
