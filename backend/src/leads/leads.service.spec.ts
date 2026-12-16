import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus,
  Priority,
  Role,
  Source,
} from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateLeadDto } from './dto/create-lead.dto.js';
import { ListLeadsQueryDto } from './dto/list-leads-query.dto.js';
import type { UpdateLeadDto } from './dto/update-lead.dto.js';
import { LeadsService } from './leads.service.js';

describe('LeadsService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const otherRepId = '00000000-0000-4000-8000-000000000002';
  const adminId = '00000000-0000-4000-8000-000000000003';
  const leadId = '00000000-0000-4000-8000-000000000101';
  const companyId = '00000000-0000-4000-8000-000000000102';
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
  const admin: AuthUser = {
    ...rep,
    id: adminId,
    email: 'admin@example.test',
    role: Role.ADMIN,
  };
  const lead = {
    id: leadId,
    name: 'Example Lead',
    email: 'lead@example.test',
    phone: null,
    source: Source.REFERRAL,
    status: LeadStatus.NEW,
    priority: Priority.MEDIUM,
    notes: null,
    ownerId: repId,
    archivedAt: null,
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
  const findContact = vi.fn();
  const findCompany = vi.fn();
  const updateMany = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const findOwner = vi.fn();
  const service = new LeadsService({
    lead: {
      create,
      findMany,
      count,
      findFirst,
      updateMany,
      findUniqueOrThrow,
    },
    contact: { findFirst: findContact },
    company: { findFirst: findCompany },
    user: { findFirst: findOwner },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('links a lead to its selected contact and the contact company', async () => {
    findContact.mockResolvedValue({ id: leadId, companyId: otherRepId });
    findCompany.mockResolvedValue({ id: otherRepId });
    create.mockResolvedValue(lead);

    await service.create(
      {
        name: 'Linked lead',
        contactId: leadId,
      } as CreateLeadDto,
      rep,
    );

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          contactId: leadId,
          companyId: otherRepId,
        }),
      }),
    );
  });

  it('rejects a lead contact that belongs to a different company', async () => {
    findContact.mockResolvedValue({ id: leadId, companyId: otherRepId });
    findCompany.mockResolvedValue({ id: companyId });

    await expect(
      service.create(
        {
          name: 'Mismatched lead',
          companyId,
          contactId: leadId,
        } as CreateLeadDto,
        rep,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(create).not.toHaveBeenCalled();
  });

  it('assigns a representative-created lead to the authenticated representative', async () => {
    create.mockResolvedValue(lead);

    await service.create({ name: 'Example Lead' } as CreateLeadDto, rep);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Example Lead',
          ownerId: repId,
          source: Source.OTHER,
          status: LeadStatus.NEW,
          priority: Priority.MEDIUM,
        }),
      }),
    );
    expect(findOwner).not.toHaveBeenCalled();
  });

  it('requires admins to assign new leads to an active sales representative', async () => {
    await expect(
      service.create({ name: 'Unassigned' } as CreateLeadDto, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();

    findOwner.mockResolvedValue(null);
    await expect(
      service.create(
        {
          name: 'Inactive owner',
          ownerId: otherRepId,
        } as CreateLeadDto,
        admin,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findOwner).toHaveBeenCalledWith({
      where: { id: otherRepId, role: Role.SALES_REP, isActive: true },
      select: { id: true },
    });
  });

  it('scopes representative lists to their own leads and returns page metadata', async () => {
    findMany.mockResolvedValue([lead]);
    count.mockResolvedValue(11);

    const result = await service.list(
      Object.assign(new ListLeadsQueryDto(), {
        search: 'example',
        status: LeadStatus.NEW,
        source: Source.REFERRAL,
        ownerId: otherRepId,
        page: 2,
        pageSize: 10,
      }),
      rep,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ownerId: repId,
          archivedAt: null,
          status: LeadStatus.NEW,
          source: Source.REFERRAL,
          OR: [
            { name: { contains: 'example', mode: 'insensitive' } },
            { email: { contains: 'example', mode: 'insensitive' } },
          ],
        }),
        skip: 10,
        take: 10,
      }),
    );
    expect(result).toEqual({
      data: [lead],
      meta: { page: 2, pageSize: 10, total: 11, totalPages: 2 },
    });
  });

  it('allows admins to filter leads by owner', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);

    await service.list(
      Object.assign(new ListLeadsQueryDto(), { ownerId: repId }),
      admin,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ ownerId: repId }),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 20,
      }),
    );
  });

  it('returns 404 for another representative’s lead', async () => {
    findFirst.mockResolvedValue(null);

    await expect(service.getOne(leadId, rep)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: leadId, archivedAt: null, ownerId: repId },
      }),
    );
  });

  it('does not allow representatives to reassign leads', async () => {
    await expect(
      service.update(leadId, { ownerId: otherRepId } as UpdateLeadDto, rep),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('allows admins to reassign a lead only to an active sales representative', async () => {
    findFirst.mockResolvedValueOnce(lead).mockResolvedValueOnce({
      ...lead,
      ownerId: otherRepId,
    });
    findOwner.mockResolvedValue({ id: otherRepId });
    updateMany.mockResolvedValue({ count: 1 });

    await service.update(
      leadId,
      { ownerId: otherRepId } as UpdateLeadDto,
      admin,
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: leadId, archivedAt: null },
      data: { ownerId: otherRepId },
    });
  });

  it('soft archives leads without deleting them', async () => {
    updateMany.mockResolvedValue({ count: 1 });
    findUniqueOrThrow.mockResolvedValue({
      ...lead,
      archivedAt: new Date(),
    });

    await service.archive(leadId, rep);

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: leadId, archivedAt: null, ownerId: repId },
      data: { archivedAt: expect.any(Date) },
    });
    expect(findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: leadId } }),
    );
  });
});
