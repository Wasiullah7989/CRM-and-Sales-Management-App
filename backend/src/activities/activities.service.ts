import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateActivityDto } from './dto/create-activity.dto.js';
import type { ListActivitiesQueryDto } from './dto/list-activities-query.dto.js';

const activitySelect = {
  id: true,
  note: true,
  authorId: true,
  leadId: true,
  dealId: true,
  createdAt: true,
  author: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
    },
  },
} satisfies Prisma.ActivitySelect;

@Injectable()
export class ActivitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateActivityDto, user: AuthUser) {
    this.validateParent(dto.leadId, dto.dealId);
    await this.assertAccessibleParent(dto.leadId, dto.dealId, user);
    return this.prisma.activity.create({
      data: {
        note: dto.note,
        authorId: user.id,
        leadId: dto.leadId ?? null,
        dealId: dto.dealId ?? null,
      },
      select: activitySelect,
    });
  }

  async list(query: ListActivitiesQueryDto, user: AuthUser) {
    this.validateParent(query.leadId, query.dealId);
    await this.assertAccessibleParent(query.leadId, query.dealId, user);
    return this.prisma.activity.findMany({
      where: query.leadId
        ? { leadId: query.leadId }
        : { dealId: query.dealId },
      select: activitySelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  private validateParent(
    leadId: string | undefined,
    dealId: string | undefined,
  ): void {
    if (Boolean(leadId) === Boolean(dealId)) {
      throw new BadRequestException(
        'An activity must be linked to exactly one lead or deal.',
      );
    }
  }

  private async assertAccessibleParent(
    leadId: string | undefined,
    dealId: string | undefined,
    user: AuthUser,
  ): Promise<void> {
    if (leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: {
          id: leadId,
          archivedAt: null,
          ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      });
      if (!lead) throw new NotFoundException('Lead not found.');
      return;
    }
    const deal = await this.prisma.deal.findFirst({
      where: {
        id: dealId,
        archivedAt: null,
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: { id: true },
    });
    if (!deal) throw new NotFoundException('Deal not found.');
  }
}
