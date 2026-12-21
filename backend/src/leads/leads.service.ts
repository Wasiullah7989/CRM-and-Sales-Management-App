import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus,
  Prisma,
  Priority,
  Role,
  Source,
  TaskStatus,
} from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateLeadDto } from './dto/create-lead.dto.js';
import type { ListLeadsQueryDto } from './dto/list-leads-query.dto.js';
import type { UpdateLeadDto } from './dto/update-lead.dto.js';

const leadSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  source: true,
  status: true,
  priority: true,
  notes: true,
  ownerId: true,
  companyId: true,
  contactId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
    },
  },
  company: { select: { id: true, name: true, website: true, industry: true } },
  contact: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      companyId: true,
    },
  },
} satisfies Prisma.LeadSelect;

type LeadRecord = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;

export interface LeadListResult {
  data: LeadRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class LeadsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateLeadDto, user: AuthUser): Promise<LeadRecord> {
    const ownerId = await this.resolveOwner(dto.ownerId, user);
    const contactId = dto.contactId ?? null;
    let companyId = dto.companyId ?? null;
    // Default a contact-linked lead to that contact's company.
    if (dto.companyId === undefined && contactId) {
      companyId = (await this.findAccessibleContact(contactId, user)).companyId;
    }
    await this.validateAssociations(companyId, contactId, user);

    return this.prisma.lead.create({
      data: {
        name: dto.name,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        source: dto.source ?? Source.OTHER,
        status: dto.status ?? LeadStatus.NEW,
        priority: dto.priority ?? Priority.MEDIUM,
        notes: dto.notes ?? null,
        companyId,
        contactId,
        ownerId,
      },
      select: leadSelect,
    });
  }

  async list(
    query: ListLeadsQueryDto,
    user: AuthUser,
  ): Promise<LeadListResult> {
    // Apply representative ownership in SQL so pagination/counts cannot expose other owners' records.
    const where: Prisma.LeadWhereInput = {
      archivedAt: null,
      ...(user.role === Role.SALES_REP
        ? { ownerId: user.id }
        : query.ownerId
          ? { ownerId: query.ownerId }
          : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.LeadOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'desc' },
    ];

    const [data, total] = await Promise.all([
      this.prisma.lead.findMany({
        where,
        select: leadSelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.lead.count({ where }),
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

  async getOne(id: string, user: AuthUser): Promise<LeadRecord> {
    const lead = await this.prisma.lead.findFirst({
      where: this.accessibleLeadWhere(id, user),
      select: leadSelect,
    });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }
    return lead;
  }

  async update(
    id: string,
    dto: UpdateLeadDto,
    user: AuthUser,
  ): Promise<LeadRecord> {
    const fields = Object.keys(dto);
    if (fields.length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (user.role === Role.SALES_REP && dto.ownerId !== undefined) {
      throw new ForbiddenException(
        'Sales representatives cannot reassign leads.',
      );
    }

    const currentLead = await this.getOne(id, user);
    if (user.role === Role.ADMIN && dto.ownerId) {
      await this.assertActiveSalesRepresentative(dto.ownerId);
    }

    let companyId =
      dto.companyId !== undefined ? dto.companyId : currentLead.companyId;
    const contactId =
      dto.contactId !== undefined ? dto.contactId : currentLead.contactId;
    if (
      dto.contactId !== undefined &&
      dto.contactId !== null &&
      dto.companyId === undefined
    ) {
      const selectedContact = await this.findAccessibleContact(
        dto.contactId,
        user,
      );
      if (selectedContact.companyId) {
        companyId = selectedContact.companyId;
      }
    }
    if (dto.companyId !== undefined || dto.contactId !== undefined) {
      await this.validateAssociations(companyId, contactId, user);
    }

    const data: Prisma.LeadUncheckedUpdateManyInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.source !== undefined) data.source = dto.source;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.ownerId !== undefined) data.ownerId = dto.ownerId;
    if (dto.companyId !== undefined || companyId !== currentLead.companyId) {
      data.companyId = companyId;
    }
    if (dto.contactId !== undefined) data.contactId = contactId;

    // Keep the ownership predicate in the write itself to prevent authorization races.
    return this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.lead.updateMany({
        where: this.accessibleLeadWhere(id, user),
        data,
      });
      if (updated.count !== 1) {
        throw new NotFoundException('Lead not found.');
      }

      const updatedLead = await transaction.lead.findFirst({
        where: this.accessibleLeadWhere(id, user),
        select: leadSelect,
      });
      if (!updatedLead) {
        throw new NotFoundException('Lead not found.');
      }

      if (dto.status === LeadStatus.QUALIFIED) {
        await transaction.task.createMany({
          data: [
            {
              title: `Follow up with qualified lead: ${updatedLead.name}`.slice(
                0,
                200,
              ),
              description: 'Follow up with this qualified lead.',
              dueAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
              status: TaskStatus.PENDING,
              dedupeKey: `auto:qualified:${id}`,
              assigneeId: updatedLead.ownerId,
              leadId: id,
            },
          ],
          skipDuplicates: true,
        });
      }

      return updatedLead;
    });
  }

  async archive(id: string, user: AuthUser): Promise<LeadRecord> {
    const archivedAt = new Date();
    const result = await this.prisma.lead.updateMany({
      where: this.accessibleLeadWhere(id, user),
      data: { archivedAt },
    });
    if (result.count !== 1) {
      throw new NotFoundException('Lead not found.');
    }

    return this.prisma.lead.findUniqueOrThrow({
      where: { id },
      select: leadSelect,
    });
  }

  private accessibleLeadWhere(
    id: string,
    user: AuthUser,
  ): Prisma.LeadWhereInput {
    return {
      id,
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
  }

  private async resolveOwner(
    requestedOwnerId: string | undefined,
    user: AuthUser,
  ): Promise<string> {
    if (user.role === Role.SALES_REP) {
      if (requestedOwnerId !== undefined) {
        throw new ForbiddenException(
          'Sales representatives cannot assign leads to another owner.',
        );
      }
      return user.id;
    }

    if (!requestedOwnerId) {
      throw new BadRequestException(
        'An active sales representative must be selected as the lead owner.',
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
        'Lead owner must be an active sales representative.',
      );
    }
  }

  private async validateAssociations(
    companyId: string | null,
    contactId: string | null,
    user: AuthUser,
  ): Promise<void> {
    if (companyId) {
      const company = await this.prisma.company.findFirst({
        where: {
          id: companyId,
          ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      });
      if (!company) {
        throw new NotFoundException('Company not found.');
      }
    }
    if (contactId) {
      const contact = await this.findAccessibleContact(contactId, user);
      if (contact.companyId && contact.companyId !== companyId) {
        throw new BadRequestException(
          'The selected contact belongs to a different company.',
        );
      }
    }
  }

  private async findAccessibleContact(
    id: string,
    user: AuthUser,
  ): Promise<{ id: string; companyId: string | null }> {
    const contact = await this.prisma.contact.findFirst({
      where: {
        id,
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: { id: true, companyId: true },
    });
    if (!contact) {
      throw new NotFoundException('Contact not found.');
    }
    return contact;
  }
}
