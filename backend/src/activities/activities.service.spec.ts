import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ActivitiesService } from './activities.service.js';

describe('ActivitiesService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const leadId = '00000000-0000-4000-8000-000000000101';
  const dealId = '00000000-0000-4000-8000-000000000201';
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
  const findLead = vi.fn();
  const findDeal = vi.fn();
  const service = new ActivitiesService({
    activity: { create, findMany },
    lead: { findFirst: findLead },
    deal: { findFirst: findDeal },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires exactly one lead or deal parent', async () => {
    await expect(
      service.create({ note: 'Unlinked note' }, rep),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.create({ note: 'Two parents', leadId, dealId }, rep),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a note authored by the current user on an owned lead', async () => {
    findLead.mockResolvedValue({ id: leadId });
    create.mockResolvedValue({ id: 'note-id', note: 'Called the lead' });

    await service.create({ note: 'Called the lead', leadId }, rep);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          note: 'Called the lead',
          authorId: repId,
          leadId,
          dealId: null,
        },
      }),
    );
  });

  it('lists deal notes newest first and rejects inaccessible deals', async () => {
    findDeal.mockResolvedValue({ id: dealId });
    findMany.mockResolvedValue([]);

    await service.list({ dealId }, rep);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dealId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );

    findDeal.mockResolvedValue(null);
    await expect(service.list({ dealId }, rep)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
