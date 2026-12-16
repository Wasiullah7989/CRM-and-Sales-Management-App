import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DealStage, Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangeDealStageDto } from './dto/change-deal-stage.dto.js';
import type { CreateDealDto } from './dto/create-deal.dto.js';
import type { ListDealsQueryDto } from './dto/list-deals-query.dto.js';
import type { UpdateDealDto } from './dto/update-deal.dto.js';

const ownerSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

const dealListSelect = {
  id: true,
  title: true,
  value: true,
  expectedCloseDate: true,
  stage: true,
  ownerId: true,
  leadId: true,
  companyId: true,
  contactId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: ownerSelect },
  lead: { select: { id: true, name: true, status: true, ownerId: true } },
  company: { select: { id: true, name: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true, companyId: true },
  },
} satisfies Prisma.DealSelect;

const dealDetailSelect = {
  ...dealListSelect,
  stageHistory: {
    select: {
      id: true,
      fromStage: true,
      toStage: true,
      changedAt: true,
      changedBy: { select: ownerSelect },
    },
    orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
  },
} satisfies Prisma.DealSelect;

type DealListRecord = Prisma.DealGetPayload<{
  select: typeof dealListSelect;
}>;
type DealRecord = Prisma.DealGetPayload<{ select: typeof dealDetailSelect }>;

export interface DealListResult {
  data: DealListRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

const openStages = [
  DealStage.NEW_OPPORTUNITY,
  DealStage.IN_DISCUSSION,
  DealStage.PROPOSAL,
  DealStage.NEGOTIATION,
] as const;

@Injectable()
export class DealsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDealDto, user: AuthUser): Promise<DealRecord> {
    const ownerId = await this.resolveOwner(dto.ownerId, user);
    const lead = await this.findAccessibleLead(dto.leadId, user);
    const contactId =
      dto.contactId !== undefined ? dto.contactId : lead.contactId;
    const contact = contactId
      ? await this.findAccessibleContact(contactId, user)
      : null;
    const companyId =
      dto.companyId !== undefined
        ? dto.companyId
        : contact?.companyId ?? (dto.contactId === undefined ? lead.companyId : null);
    const associations = await this.validateAssociations(
      companyId,
      contactId,
      user,
    );

    return this.prisma.$transaction(async (transaction) => {
      const deal = await transaction.deal.create({
        data: {
          title: dto.title,
          value: dto.value ?? 0,
          expectedCloseDate: dto.expectedCloseDate
            ? new Date(dto.expectedCloseDate)
            : null,
          leadId: lead.id,
          companyId: associations.companyId,
          contactId: associations.contactId,
          ownerId,
        },
        select: dealListSelect,
      });
      await transaction.dealStageHistory.create({
        data: {
          dealId: deal.id,
          fromStage: null,
          toStage: DealStage.NEW_OPPORTUNITY,
          changedById: user.id,
        },
      });
      return transaction.deal.findUniqueOrThrow({
        where: { id: deal.id },
        select: dealDetailSelect,
      });
    });
  }

  async list(
    query: ListDealsQueryDto,
    user: AuthUser,
  ): Promise<DealListResult> {
    const where: Prisma.DealWhereInput = {
      archivedAt: null,
      ...(user.role === Role.SALES_REP
        ? { ownerId: user.id }
        : query.ownerId
          ? { ownerId: query.ownerId }
          : {}),
      ...(query.stage ? { stage: query.stage } : {}),
      ...(query.leadId ? { leadId: query.leadId } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };
    const orderBy: Prisma.DealOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'desc' },
    ];
    const [data, total] = await Promise.all([
      this.prisma.deal.findMany({
        where,
        select: dealListSelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.deal.count({ where }),
    ]);

    return {
      data,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async getOne(id: string, user: AuthUser): Promise<DealRecord> {
    const deal = await this.prisma.deal.findFirst({
      where: this.accessibleDealWhere(id, user),
      select: dealDetailSelect,
    });
    if (!deal) throw new NotFoundException('Deal not found.');
    return deal;
  }

  async update(
    id: string,
    dto: UpdateDealDto,
    user: AuthUser,
  ): Promise<DealRecord> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (user.role === Role.SALES_REP && dto.ownerId !== undefined) {
      throw new ForbiddenException(
        'Sales representatives cannot reassign deal ownership.',
      );
    }
    if (user.role === Role.ADMIN && dto.ownerId !== undefined) {
      await this.assertActiveSalesRepresentative(dto.ownerId);
    }

    const current = await this.getOne(id, user);
    const leadId = dto.leadId ?? current.leadId;
    const associationsChanged =
      dto.leadId !== undefined ||
      dto.companyId !== undefined ||
      dto.contactId !== undefined ||
      dto.ownerId !== undefined;
    let companyId =
      dto.companyId !== undefined ? dto.companyId : current.companyId;
    let associations = {
      companyId: current.companyId,
      contactId: current.contactId,
    };
    if (associationsChanged) {
      await this.findAccessibleLead(leadId, user);
      const contactId =
        dto.contactId !== undefined ? dto.contactId : current.contactId;
      const contact = contactId
        ? await this.findAccessibleContact(contactId, user)
        : null;
      if (
        dto.contactId !== undefined &&
        dto.companyId === undefined &&
        contact?.companyId
      ) {
        companyId = contact.companyId;
      }
      associations = await this.validateAssociations(
        companyId,
        contactId,
        user,
      );
    }

    const data: Prisma.DealUncheckedUpdateManyInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.value !== undefined) data.value = dto.value;
    if (dto.expectedCloseDate !== undefined) {
      data.expectedCloseDate = dto.expectedCloseDate
        ? new Date(dto.expectedCloseDate)
        : null;
    }
    if (dto.leadId !== undefined) data.leadId = leadId;
    if (dto.companyId !== undefined || companyId !== current.companyId) {
      data.companyId = associations.companyId;
    }
    if (dto.contactId !== undefined) data.contactId = associations.contactId;
    if (dto.ownerId !== undefined) data.ownerId = dto.ownerId;

    const result = await this.prisma.deal.updateMany({
      where: this.accessibleDealWhere(id, user),
      data,
    });
    if (result.count !== 1) throw new NotFoundException('Deal not found.');
    return this.getOne(id, user);
  }

  async archive(id: string, user: AuthUser): Promise<DealRecord> {
    const result = await this.prisma.deal.updateMany({
      where: this.accessibleDealWhere(id, user),
      data: { archivedAt: new Date() },
    });
    if (result.count !== 1) throw new NotFoundException('Deal not found.');
    const deal = await this.prisma.deal.findFirst({
      where: {
        id,
        archivedAt: { not: null },
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: dealDetailSelect,
    });
    if (!deal) throw new NotFoundException('Deal not found.');
    return deal;
  }

  async changeStage(
    id: string,
    dto: ChangeDealStageDto,
    user: AuthUser,
  ): Promise<DealRecord> {
    return this.prisma.$transaction(async (transaction) => {
      const where = this.accessibleDealWhere(id, user);
      const current = await transaction.deal.findFirst({
        where,
        select: { id: true, stage: true },
      });
      if (!current) throw new NotFoundException('Deal not found.');
      if (current.stage === dto.stage) {
        const unchanged = await transaction.deal.findFirst({
          where,
          select: dealDetailSelect,
        });
        if (!unchanged) throw new NotFoundException('Deal not found.');
        return unchanged;
      }
      if (!this.canTransition(current.stage, dto.stage)) {
        throw new BadRequestException(
          `Deal stage cannot move from ${current.stage} to ${dto.stage}.`,
        );
      }

      const updated = await transaction.deal.updateMany({
        where: { ...where, stage: current.stage },
        data: { stage: dto.stage },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'The deal stage changed while this update was being saved. Reload and try again.',
        );
      }
      await transaction.dealStageHistory.create({
        data: {
          dealId: id,
          fromStage: current.stage,
          toStage: dto.stage,
          changedById: user.id,
        },
      });
      const updatedDeal = await transaction.deal.findFirst({
        where,
        select: dealDetailSelect,
      });
      if (!updatedDeal) throw new NotFoundException('Deal not found.');
      return updatedDeal;
    });
  }

  private canTransition(from: DealStage, to: DealStage): boolean {
    if (from === DealStage.WON || from === DealStage.LOST) return false;
    if (to === DealStage.WON || to === DealStage.LOST) return true;
    const fromIndex = openStages.findIndex((stage) => stage === from);
    const toIndex = openStages.findIndex((stage) => stage === to);
    return toIndex > fromIndex;
  }

  private accessibleDealWhere(
    id: string,
    user: AuthUser,
  ): Prisma.DealWhereInput {
    return {
      id,
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
  }

  private async findAccessibleLead(id: string, user: AuthUser) {
    const lead = await this.prisma.lead.findFirst({
      where: {
        id,
        archivedAt: null,
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: { id: true, ownerId: true, companyId: true, contactId: true },
    });
    if (!lead) throw new NotFoundException('Lead not found.');
    return lead;
  }

  private async findAccessibleContact(id: string, user: AuthUser) {
    const contact = await this.prisma.contact.findFirst({
      where: {
        id,
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: { id: true, companyId: true },
    });
    if (!contact) throw new NotFoundException('Contact not found.');
    return contact;
  }

  private async validateAssociations(
    requestedCompanyId: string | null | undefined,
    requestedContactId: string | null | undefined,
    user: AuthUser,
  ): Promise<{ companyId: string | null; contactId: string | null }> {
    const contactId = requestedContactId ?? null;
    const contact = contactId
      ? await this.findAccessibleContact(contactId, user)
      : null;
    let companyId = requestedCompanyId ?? null;
    if (requestedCompanyId === undefined && contact?.companyId) {
      companyId = contact.companyId;
    }
    if (contact?.companyId && contact.companyId !== companyId) {
      throw new BadRequestException(
        'The selected contact belongs to a different company.',
      );
    }
    if (companyId) {
      const company = await this.prisma.company.findFirst({
        where: {
          id: companyId,
          ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      });
      if (!company) throw new NotFoundException('Company not found.');
    }
    if (!companyId && !contactId) {
      throw new BadRequestException(
        'Select a company or contact for this deal.',
      );
    }
    return { companyId, contactId };
  }

  private async resolveOwner(
    requestedOwnerId: string | undefined,
    user: AuthUser,
  ): Promise<string> {
    if (user.role === Role.SALES_REP) {
      if (requestedOwnerId !== undefined) {
        throw new ForbiddenException(
          'Sales representatives cannot assign deal ownership.',
        );
      }
      return user.id;
    }
    if (!requestedOwnerId) {
      throw new BadRequestException(
        'Select an active sales representative as the deal owner.',
      );
    }
    await this.assertActiveSalesRepresentative(requestedOwnerId);
    return requestedOwnerId;
  }

  private async assertActiveSalesRepresentative(id: string): Promise<void> {
    const owner = await this.prisma.user.findFirst({
      where: { id, role: Role.SALES_REP, isActive: true },
      select: { id: true },
    });
    if (!owner) {
      throw new BadRequestException(
        'Deal owner must be an active sales representative.',
      );
    }
  }
}
