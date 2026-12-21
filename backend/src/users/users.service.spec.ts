import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  const user = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'alex@example.com',
    firstName: 'Alex',
    lastName: 'Admin',
    role: Role.ADMIN,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  let service: UsersService;
  let findUnique: ReturnType<typeof vi.fn>;
  let count: ReturnType<typeof vi.fn>;
  let update: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    findUnique = vi.fn();
    count = vi.fn();
    update = vi.fn();
    const prisma = {
      user: {
        findUnique,
        count,
        update,
      },
    } as unknown as PrismaService;
    service = new UsersService(prisma);
  });

  it('updates user profile fields without exposing the password hash', async () => {
    const updatedUser = { ...user, firstName: 'Avery' };
    update.mockResolvedValue(updatedUser);

    await expect(
      service.update(user.id, { firstName: 'Avery' }),
    ).resolves.toEqual(updatedUser);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: user.id },
        data: { firstName: 'Avery' },
        select: expect.objectContaining({ email: true, isActive: true }),
      }),
    );
    expect(update.mock.calls[0][0].select).not.toHaveProperty('passwordHash');
  });

  it('prevents demoting the last active administrator', async () => {
    findUnique.mockResolvedValue({ role: Role.ADMIN, isActive: true });
    count.mockResolvedValue(1);

    await expect(
      service.update(user.id, { role: Role.SALES_REP }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(update).not.toHaveBeenCalled();
  });

  it('prevents deactivating the last active administrator', async () => {
    findUnique.mockResolvedValue({ role: Role.ADMIN, isActive: true });
    count.mockResolvedValue(1);

    await expect(service.setActive(user.id, false)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('returns not found when trying to deactivate a missing user', async () => {
    findUnique.mockResolvedValue(null);

    await expect(service.setActive(user.id, false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(update).not.toHaveBeenCalled();
  });
});
