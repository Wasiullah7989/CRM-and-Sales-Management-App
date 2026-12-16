import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateContactDto } from './dto/create-contact.dto.js';
import type { ListContactsQueryDto } from './dto/list-contacts-query.dto.js';
import type { UpdateContactDto } from './dto/update-contact.dto.js';

const ownerSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

const contactSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  companyId: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: ownerSelect },
  company: {
    select: {
      id: true,
      name: true,
      website: true,
      industry: true,
      ownerId: true,
    },
  },
} satisfies Prisma.ContactSelect;

const leadSelect = {
  id: true,
  name: true,
  email: true,
  status: true,
  priority: true,
  companyId: true,
  createdAt: true,
} satisfies Prisma.LeadSelect;

const dealSelect = {
  id: true,
  title: true,
  stage: true,
  value: true,
  companyId: true,
  createdAt: true,
} satisfies Prisma.DealSelect;

type ContactRecord = Prisma.ContactGetPayload<{ select: typeof contactSelect }>;

export interface ContactListResult {
  data: ContactRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateContactDto, user: AuthUser): Promise<ContactRecord> {
    const ownerId = await this.resolveOwner(dto.ownerId, user);
    if (dto.companyId) {
      await this.assertAccessibleCompany(dto.companyId, user);
    }

    return this.prisma.contact.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        companyId: dto.companyId ?? null,
        ownerId,
      },
      select: contactSelect,
    });
  }

  async list(
    query: ListContactsQueryDto,
    user: AuthUser,
  ): Promise<ContactListResult> {
    const where: Prisma.ContactWhereInput = {
      ...(user.role === Role.SALES_REP
        ? { ownerId: user.id }
        : query.ownerId
          ? { ownerId: query.ownerId }
          : {}),
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.search
        ? {
            OR: [
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.ContactOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'asc' },
    ];
    const [data, total] = await Promise.all([
      this.prisma.contact.findMany({
        where,
        select: contactSelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.contact.count({ where }),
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

  async getOne(id: string, user: AuthUser) {
    const contact = await this.prisma.contact.findFirst({
      where: this.accessibleWhere(id, user),
      select: contactSelect,
    });
    if (!contact) {
      throw new NotFoundException('Contact not found.');
    }

    const ownerFilter =
      user.role === Role.SALES_REP ? { ownerId: user.id } : {};
    const [leads, deals] = await Promise.all([
      this.prisma.lead.findMany({
        where: { contactId: id, archivedAt: null, ...ownerFilter },
        select: leadSelect,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.deal.findMany({
        where: { contactId: id, archivedAt: null, ...ownerFilter },
        select: dealSelect,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { ...contact, leads, deals };
  }

  async update(
    id: string,
    dto: UpdateContactDto,
    user: AuthUser,
  ): Promise<ContactRecord> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (user.role === Role.SALES_REP && dto.ownerId !== undefined) {
      throw new ForbiddenException(
        'Sales representatives cannot reassign contact ownership.',
      );
    }
    if (user.role === Role.ADMIN && dto.ownerId !== undefined) {
      await this.assertActiveSalesRepresentative(dto.ownerId);
    }
    if (dto.companyId) {
      await this.assertAccessibleCompany(dto.companyId, user);
    }

    const data: Prisma.ContactUncheckedUpdateManyInput = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.companyId !== undefined) data.companyId = dto.companyId;
    if (dto.ownerId !== undefined) data.ownerId = dto.ownerId;

    const result = await this.prisma.contact.updateMany({
      where: this.accessibleWhere(id, user),
      data,
    });
    if (result.count !== 1) {
      throw new NotFoundException('Contact not found.');
    }
    return this.getContactRecord(id);
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    const contact = await this.prisma.contact.findFirst({
      where: this.accessibleWhere(id, user),
      select: { id: true },
    });
    if (!contact) {
      throw new NotFoundException('Contact not found.');
    }

    if ((await this.prisma.task.count({ where: { contactId: id } })) > 0) {
      throw new ConflictException(
        'This contact has tasks and cannot be deleted yet.',
      );
    }

    try {
      const result = await this.prisma.contact.deleteMany({
        where: this.accessibleWhere(id, user),
      });
      if (result.count !== 1) {
        throw new NotFoundException('Contact not found.');
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'This contact has tasks and cannot be deleted yet.',
        );
      }
      throw error;
    }
  }

  private accessibleWhere(
    id: string,
    user: AuthUser,
  ): Prisma.ContactWhereInput {
    return {
      id,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
  }

  private async getContactRecord(id: string): Promise<ContactRecord> {
    return this.prisma.contact.findUniqueOrThrow({
      where: { id },
      select: contactSelect,
    });
  }

  private async assertAccessibleCompany(
    id: string,
    user: AuthUser,
  ): Promise<void> {
    const company = await this.prisma.company.findFirst({
      where: {
        id,
        ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
      },
      select: { id: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found.');
    }
  }

  private async resolveOwner(
    requestedOwnerId: string | undefined,
    user: AuthUser,
  ): Promise<string> {
    if (user.role === Role.SALES_REP) {
      if (requestedOwnerId !== undefined) {
        throw new ForbiddenException(
          'Sales representatives cannot assign contact ownership.',
        );
      }
      return user.id;
    }
    if (!requestedOwnerId) {
      throw new BadRequestException(
        'Select an active sales representative as the contact owner.',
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
        'Contact owner must be an active sales representative.',
      );
    }
  }
}
