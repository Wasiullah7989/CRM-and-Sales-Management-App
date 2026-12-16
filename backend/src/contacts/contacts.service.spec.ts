import { ConflictException, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ContactsService } from './contacts.service.js';

describe('ContactsService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const companyId = '00000000-0000-4000-8000-000000000101';
  const contactId = '00000000-0000-4000-8000-000000000201';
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

  const create = vi.fn();
  const findMany = vi.fn();
  const count = vi.fn();
  const findFirst = vi.fn();
  const updateMany = vi.fn();
  const deleteMany = vi.fn();
  const taskCount = vi.fn();
  const findOwner = vi.fn();
  const findCompany = vi.fn();
  const service = new ContactsService({
    contact: {
      create,
      findMany,
      count,
      findFirst,
      updateMany,
      deleteMany,
      findUniqueOrThrow: vi.fn(),
    },
    company: { findFirst: findCompany },
    lead: { findMany: vi.fn() },
    deal: { findMany: vi.fn() },
    task: { count: taskCount },
    user: { findFirst: findOwner },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects linking a representative contact to another owner’s company', async () => {
    findCompany.mockResolvedValue(null);

    await expect(
      service.create(
        {
          firstName: 'Pat',
          lastName: 'Example',
          companyId,
        },
        rep,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });

  it('prevents deleting contacts that still have tasks', async () => {
    findFirst.mockResolvedValue({ id: contactId });
    taskCount.mockResolvedValue(1);

    await expect(service.delete(contactId, rep)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('scopes contact writes to the authenticated representative', async () => {
    updateMany.mockResolvedValue({ count: 1 });
    const updated = { id: contactId, ownerId: repId };
    const findUniqueOrThrow = vi.fn().mockResolvedValue(updated);
    const updateService = new ContactsService({
      contact: {
        create,
        findMany,
        count,
        findFirst,
        updateMany,
        deleteMany,
        findUniqueOrThrow,
      },
      company: { findFirst: findCompany },
      lead: { findMany: vi.fn() },
      deal: { findMany: vi.fn() },
      user: { findFirst: findOwner },
    } as unknown as PrismaService);

    await updateService.update(contactId, { firstName: 'Updated' }, rep);

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: contactId, ownerId: repId },
      data: { firstName: 'Updated' },
    });
  });
});
