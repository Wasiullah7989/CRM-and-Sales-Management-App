import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, TaskStatus } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTaskDto } from './dto/create-task.dto.js';
import type { ListTasksQueryDto } from './dto/list-tasks-query.dto.js';
import type { UpdateTaskDto } from './dto/update-task.dto.js';

const taskSelect = {
  id: true,
  title: true,
  description: true,
  dueAt: true,
  status: true,
  assigneeId: true,
  leadId: true,
  contactId: true,
  dealId: true,
  createdAt: true,
  updatedAt: true,
  assignee: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
    },
  },
  lead: { select: { id: true, name: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true },
  },
  deal: { select: { id: true, title: true } },
} satisfies Prisma.TaskSelect;

type TaskRecord = Prisma.TaskGetPayload<{ select: typeof taskSelect }>;

export interface TaskListResult {
  data: TaskRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTaskDto, user: AuthUser): Promise<TaskRecord> {
    const assigneeId = await this.resolveAssignee(dto.assigneeId, user);
    const relations = {
      leadId: dto.leadId ?? null,
      contactId: dto.contactId ?? null,
      dealId: dto.dealId ?? null,
    };
    if (!relations.leadId && !relations.contactId && !relations.dealId) {
      throw new BadRequestException(
        'Link the task to at least one lead, contact, or deal.',
      );
    }
    await this.assertRelatedRecords(relations, assigneeId);

    return this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        dueAt: new Date(dto.dueAt),
        status: TaskStatus.PENDING,
        assigneeId,
        ...relations,
      },
      select: taskSelect,
    });
  }

  async list(
    query: ListTasksQueryDto,
    user: AuthUser,
  ): Promise<TaskListResult> {
    if (query.dueWindow && query.status && query.status !== TaskStatus.PENDING) {
      throw new BadRequestException(
        'Upcoming and overdue filters apply only to pending tasks.',
      );
    }

    const now = new Date();
    const where: Prisma.TaskWhereInput = {
      ...(user.role === Role.SALES_REP
        ? { assigneeId: user.id }
        : query.assigneeId
          ? { assigneeId: query.assigneeId }
          : {}),
      ...(query.dueWindow
        ? {
            status: TaskStatus.PENDING,
            dueAt:
              query.dueWindow === 'upcoming'
                ? { gte: now }
                : { lt: now },
          }
        : query.status
          ? { status: query.status }
          : {}),
      ...(query.leadId ? { leadId: query.leadId } : {}),
      ...(query.contactId ? { contactId: query.contactId } : {}),
      ...(query.dealId ? { dealId: query.dealId } : {}),
    };
    const orderBy: Prisma.TaskOrderByWithRelationInput[] = [
      { [query.sortBy]: query.sortOrder },
      { id: 'desc' },
    ];
    const [data, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        select: taskSelect,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.task.count({ where }),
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

  async update(
    id: string,
    dto: UpdateTaskDto,
    user: AuthUser,
  ): Promise<TaskRecord> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Provide at least one field to update.');
    }
    await this.getTaskRecord(id, user);

    const data: Prisma.TaskUncheckedUpdateManyInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.dueAt !== undefined) data.dueAt = new Date(dto.dueAt);
    if (dto.status !== undefined) data.status = dto.status;
    const result = await this.prisma.task.updateMany({
      where: this.accessibleTaskWhere(id, user),
      data,
    });
    if (result.count !== 1) throw new NotFoundException('Task not found.');
    return this.getTaskRecord(id, user);
  }

  private async getTaskRecord(id: string, user: AuthUser): Promise<TaskRecord> {
    const task = await this.prisma.task.findFirst({
      where: this.accessibleTaskWhere(id, user),
      select: taskSelect,
    });
    if (!task) throw new NotFoundException('Task not found.');
    return task;
  }

  private accessibleTaskWhere(
    id: string,
    user: AuthUser,
  ): Prisma.TaskWhereInput {
    return {
      id,
      ...(user.role === Role.SALES_REP ? { assigneeId: user.id } : {}),
    };
  }

  private async assertRelatedRecords(
    relations: {
      leadId: string | null;
      contactId: string | null;
      dealId: string | null;
    },
    assigneeId: string,
  ): Promise<void> {
    const ownerScope = { ownerId: assigneeId };
    if (relations.leadId) {
      const lead = await this.prisma.lead.findFirst({
        where: {
          id: relations.leadId,
          archivedAt: null,
          ...ownerScope,
        },
        select: { id: true },
      });
      if (!lead) throw new NotFoundException('Lead not found for assignee.');
    }
    if (relations.contactId) {
      const contact = await this.prisma.contact.findFirst({
        where: { id: relations.contactId, ...ownerScope },
        select: { id: true },
      });
      if (!contact) {
        throw new NotFoundException('Contact not found for assignee.');
      }
    }
    if (relations.dealId) {
      const deal = await this.prisma.deal.findFirst({
        where: {
          id: relations.dealId,
          archivedAt: null,
          ...ownerScope,
        },
        select: { id: true },
      });
      if (!deal) throw new NotFoundException('Deal not found for assignee.');
    }
  }

  private async resolveAssignee(
    requestedAssigneeId: string | undefined,
    user: AuthUser,
  ): Promise<string> {
    if (user.role === Role.SALES_REP) {
      if (requestedAssigneeId !== undefined) {
        throw new ForbiddenException(
          'Sales representatives cannot reassign tasks.',
        );
      }
      return user.id;
    }
    if (!requestedAssigneeId) {
      throw new BadRequestException(
        'Select an active sales representative for this task.',
      );
    }
    const assignee = await this.prisma.user.findFirst({
      where: {
        id: requestedAssigneeId,
        role: Role.SALES_REP,
        isActive: true,
      },
      select: { id: true },
    });
    if (!assignee) {
      throw new BadRequestException(
        'Task assignee must be an active sales representative.',
      );
    }
    return assignee.id;
  }
}
