import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateDealAssociationsDto } from './dto/update-deal-associations.dto.js';

const dealSelect = {
  id: true,
  title: true,
  stage: true,
  value: true,
  ownerId: true,
  leadId: true,
  companyId: true,
  contactId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  company: { select: { id: true, name: true } },
  contact: {
    select: { id: true, firstName: true, lastName: true, companyId: true },
  },
} satisfies Prisma.DealSelect;

@Injectable()
export class DealAssociationsService {
  constructor(private readonly prisma: PrismaService) {}

  async update(id: string, dto: UpdateDealAssociationsDto, user: AuthUser) {
    if (dto.companyId === undefined && dto.contactId === undefined) {
      throw new BadRequestException(
        'Provide a company or contact association to update.',
      );
    }

    const accessibleWhere: Prisma.DealWhereInput = {
      id,
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const existing = await this.prisma.deal.findFirst({
      where: accessibleWhere,
      select: { id: true, companyId: true, contactId: true },
    });
    if (!existing) {
      throw new NotFoundException('Deal not found.');
    }

    let companyId =
      dto.companyId !== undefined ? dto.companyId : existing.companyId;
    const contactId =
      dto.contactId !== undefined ? dto.contactId : existing.contactId;

    const contact = contactId
      ? await this.prisma.contact.findFirst({
          where: {
            id: contactId,
            ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
          },
          select: { id: true, companyId: true },
        })
      : null;
    if (contactId && !contact) {
      throw new NotFoundException('Contact not found.');
    }

    // Use a contact's company unless the client explicitly supplies one.
    if (dto.companyId === undefined && contact?.companyId) {
      companyId = contact.companyId;
    }
    if (contact?.companyId && contact.companyId !== companyId) {
      throw new BadRequestException(
        'The selected contact belongs to a different company.',
      );
    }

    if (companyId) {
      const company = await this.prisma.company.findFirst({
        where: {
          id: companyId,
          ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      });
      if (!company) {
        throw new NotFoundException('Company not found.');
      }
    }

    const data: Prisma.DealUncheckedUpdateManyInput = {};
    if (dto.companyId !== undefined || companyId !== existing.companyId) {
      data.companyId = companyId;
    }
    if (dto.contactId !== undefined) {
      data.contactId = contactId;
    }
    const result = await this.prisma.deal.updateMany({
      where: accessibleWhere,
      data,
    });
    if (result.count !== 1) {
      throw new NotFoundException('Deal not found.');
    }

    return this.prisma.deal.findUniqueOrThrow({
      where: { id },
      select: dealSelect,
    });
  }
}
