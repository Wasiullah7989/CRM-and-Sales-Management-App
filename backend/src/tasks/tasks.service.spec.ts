import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Role, TaskStatus } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto.js';
import { TasksService } from './tasks.service.js';

describe('TasksService', () => {
  const repId = '00000000-0000-4000-8000-000000000001';
  const leadId = '00000000-0000-4000-8000-000000000101';
  const taskId = '00000000-0000-4000-8000-000000000201';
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
  const findLead = vi.fn();
  const service = new TasksService({
    task: { create, findMany, count, findFirst, updateMany },
    lead: { findFirst: findLead },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires at least one linked record', async () => {
    await expect(
      service.create(
        { title: 'Unlinked task', dueAt: '2026-01-02T10:00:00.000Z' },
        rep,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a pending task for its linked record owner', async () => {
    findLead.mockResolvedValue({ id: leadId });
    create.mockResolvedValue({
      id: taskId,
      title: 'Follow up',
      status: TaskStatus.PENDING,
    });

    await service.create(
      {
        title: 'Follow up',
        dueAt: '2026-01-02T10:00:00.000Z',
        leadId,
      },
      rep,
    );

    expect(findLead).toHaveBeenCalledWith({
      where: { id: leadId, archivedAt: null, ownerId: repId },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: TaskStatus.PENDING,
          assigneeId: repId,
          leadId,
        }),
      }),
    );
  });

  it('filters upcoming tasks to the representative’s pending tasks', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);

    await service.list(
      Object.assign(new ListTasksQueryDto(), { dueWindow: 'upcoming' }),
      rep,
    );

    const where = findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      assigneeId: repId,
      status: TaskStatus.PENDING,
    });
    expect(where.dueAt.gte).toBeInstanceOf(Date);
  });

  it('hides another representative’s task on update', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.update(taskId, { status: TaskStatus.COMPLETED }, rep),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
