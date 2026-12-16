import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DealAssociationsService } from './deal-associations.service.js';

describe('DealAssociationsService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const companyId = '00000000-0000-4000-8000-000000000101';
  const contactId = '00000000-0000-4000-8000-000000000201';
  const dealId = '00000000-0000-4000-8000-000000000301';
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
  const findContact = vi.fn();
  const findCompany = vi.fn();
  const updateMany = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const service = new DealAssociationsService({
    deal: { findFirst, updateMany, findUniqueOrThrow },
    contact: { findFirst: findContact },
    company: { findFirst: findCompany },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets the company from a selected company-owned contact', async () => {
    findFirst.mockResolvedValue({
      id: dealId,
      companyId: null,
      contactId: null,
    });
    findContact.mockResolvedValue({ id: contactId, companyId });
    findCompany.mockResolvedValue({ id: companyId });
    updateMany.mockResolvedValue({ count: 1 });
    findUniqueOrThrow.mockResolvedValue({
      id: dealId,
      companyId,
      contactId,
    });

    await service.update(dealId, { contactId }, rep);

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: dealId, archivedAt: null, ownerId: repId },
      data: { companyId, contactId },
    });
  });

  it('rejects a contact that conflicts with the selected company', async () => {
    findFirst.mockResolvedValue({
      id: dealId,
      companyId,
      contactId: null,
    });
    findContact.mockResolvedValue({
      id: contactId,
      companyId: '00000000-0000-4000-8000-000000000102',
    });
    await expect(
      service.update(dealId, { companyId, contactId }, rep),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('hides another representative’s deal', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.update(dealId, { companyId }, rep),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
