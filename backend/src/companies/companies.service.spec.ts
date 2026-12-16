import { BadRequestException } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListCompaniesQueryDto } from './dto/list-companies-query.dto.js';
import { CompaniesService } from './companies.service.js';

describe('CompaniesService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const otherRepId = '00000000-0000-4000-8000-000000000002';
  const companyId = '00000000-0000-4000-8000-000000000101';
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
  const admin: AuthUser = { ...rep, role: Role.ADMIN };
  const company = {
    id: companyId,
    name: 'Example Company',
    website: null,
    industry: null,
    ownerId: repId,
    createdAt: now,
    updatedAt: now,
    owner: {
      id: repId,
      email: rep.email,
      firstName: rep.firstName,
      lastName: rep.lastName,
      role: rep.role,
      isActive: true,
    },
  };

  const create = vi.fn();
  const findMany = vi.fn();
  const count = vi.fn();
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  const deleteMany = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const findOwner = vi.fn();
  const service = new CompaniesService({
    company: {
      create,
      findMany,
      count,
      findFirst,
      updateMany,
      deleteMany,
      findUniqueOrThrow,
    },
    contact: { findMany: vi.fn() },
    lead: { findMany: vi.fn() },
    deal: { findMany: vi.fn() },
    user: { findFirst: findOwner },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('assigns a representative-created company to that representative', async () => {
    create.mockResolvedValue(company);

    await service.create({ name: company.name }, rep);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: company.name, ownerId: repId }),
      }),
    );
    expect(findOwner).not.toHaveBeenCalled();
  });

  it('requires an active sales-rep owner for admin-created companies', async () => {
    await expect(
      service.create({ name: company.name }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);

    findOwner.mockResolvedValue(null);
    await expect(
      service.create({ name: company.name, ownerId: otherRepId }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('scopes representative company lists and returns pagination metadata', async () => {
    findMany.mockResolvedValue([company]);
    count.mockResolvedValue(1);

    const result = await service.list(
      Object.assign(new ListCompaniesQueryDto(), {
        search: 'example',
        page: 1,
        pageSize: 20,
      }),
      rep,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ownerId: repId,
          OR: [
            { name: { contains: 'example', mode: 'insensitive' } },
            { industry: { contains: 'example', mode: 'insensitive' } },
            { website: { contains: 'example', mode: 'insensitive' } },
          ],
        },
        skip: 0,
        take: 20,
      }),
    );
    expect(result.meta).toEqual({
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    });
  });

  it('returns 404 when a representative deletes another owner’s company', async () => {
    deleteMany.mockResolvedValue({ count: 0 });

    await expect(service.delete(companyId, rep)).rejects.toMatchObject({
      status: 404,
    });
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: companyId, ownerId: repId },
    });
  });
});
