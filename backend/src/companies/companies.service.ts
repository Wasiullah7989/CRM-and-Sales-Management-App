import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCompanyDto } from './dto/create-company.dto.js';
import type { ListCompaniesQueryDto } from './dto/list-companies-query.dto.js';
import type { UpdateCompanyDto } from './dto/update-company.dto.js';

const ownerSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

const companySelect = {
  id: true,
  name: true,
  website: true,
  industry: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: ownerSelect },
} satisfies Prisma.CompanySelect;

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
} satisfies Prisma.ContactSelect;

const leadSelect = {
  id: true,
  name: true,
  email: true,
  status: true,
  priority: true,
  contactId: true,
  createdAt: true,
} satisfies Prisma.LeadSelect;

const dealSelect = {
  id: true,
  title: true,
  stage: true,
  value: true,
  contactId: true,
  createdAt: true,
} satisfies Prisma.DealSelect;

type CompanyRecord = Prisma.CompanyGetPayload<{ select: typeof companySelect }>;

export interface CompanyListResult {
  data: CompanyRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCompanyDto, user: AuthUser): Promise<CompanyRecord> {
    const ownerId = await this.resolveOwner(dto.ownerId, user);
    return this.prisma.company.create({
      data: {
        name: dto.name,
        website: dto.website ?? null,
        industry: dto.industry ?? null,
        ownerId,
      },
      select: companySelect,
    });
  }

  async list(
    query: ListCompaniesQueryDto,
    user: AuthUser,
  ): Promise<CompanyListResult> {
    const where: Prisma.CompanyWhereInput = {
      ...(user.role === Role.SALES_REP
        ? { ownerId: user.id }
        : query.ownerId
          ? { ownerId: query.ownerId }
          : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { industry: { contains: query.search, mode: 'insensitive' } },
              { website: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.CompanyOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'asc' },
    ];
    const [data, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        select: companySelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.company.count({ where }),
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
    const company = await this.prisma.company.findFirst({
      where: this.accessibleWhere(id, user),
      select: companySelect,
    });
    if (!company) {
      throw new NotFoundException('Company not found.');
    }

    const ownerFilter =
      user.role === Role.SALES_REP ? { ownerId: user.id } : {};
    const [contacts, leads, deals] = await Promise.all([
      this.prisma.contact.findMany({
        where: { companyId: id, ...ownerFilter },
        select: contactSelect,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      }),
      this.prisma.lead.findMany({
        where: { companyId: id, archivedAt: null, ...ownerFilter },
        select: leadSelect,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.deal.findMany({
        where: { companyId: id, archivedAt: null, ...ownerFilter },
        select: dealSelect,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return { ...company, contacts, leads, deals };
  }

  async update(
    id: string,
    dto: UpdateCompanyDto,
    user: AuthUser,
  ): Promise<CompanyRecord> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    if (user.role === Role.SALES_REP && dto.ownerId !== undefined) {
      throw new ForbiddenException(
        'Sales representatives cannot reassign company ownership.',
      );
    }
    if (user.role === Role.ADMIN && dto.ownerId !== undefined) {
      await this.assertActiveSalesRepresentative(dto.ownerId);
    }

    const data: Prisma.CompanyUncheckedUpdateManyInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.website !== undefined) data.website = dto.website;
    if (dto.industry !== undefined) data.industry = dto.industry;
    if (dto.ownerId !== undefined) data.ownerId = dto.ownerId;

    const result = await this.prisma.company.updateMany({
      where: this.accessibleWhere(id, user),
      data,
    });
    if (result.count !== 1) {
      throw new NotFoundException('Company not found.');
    }
    return this.getCompanyRecord(id);
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    const result = await this.prisma.company.deleteMany({
      where: this.accessibleWhere(id, user),
    });
    if (result.count !== 1) {
      throw new NotFoundException('Company not found.');
    }
  }

  private accessibleWhere(
    id: string,
    user: AuthUser,
  ): Prisma.CompanyWhereInput {
    return {
      id,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
  }

  private async getCompanyRecord(id: string): Promise<CompanyRecord> {
    return this.prisma.company.findUniqueOrThrow({
      where: { id },
      select: companySelect,
    });
  }

  private async resolveOwner(
    requestedOwnerId: string | undefined,
    user: AuthUser,
  ): Promise<string> {
    if (user.role === Role.SALES_REP) {
      if (requestedOwnerId !== undefined) {
        throw new ForbiddenException(
          'Sales representatives cannot assign company ownership.',
        );
      }
      return user.id;
    }
    if (!requestedOwnerId) {
      throw new BadRequestException(
        'Select an active sales representative as the company owner.',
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
        'Company owner must be an active sales representative.',
      );
    }
  }
}
