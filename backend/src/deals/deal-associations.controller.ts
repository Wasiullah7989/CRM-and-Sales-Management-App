import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { DealAssociationsService } from './deal-associations.service.js';
import { UpdateDealAssociationsDto } from './dto/update-deal-associations.dto.js';

@Controller('deals')
@Roles(Role.ADMIN, Role.SALES_REP)
export class DealAssociationsController {
  constructor(
    private readonly dealAssociationsService: DealAssociationsService,
  ) {}

  @Patch(':id/associations')
  updateAssociations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDealAssociationsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dealAssociationsService.update(id, dto, user);
  }
}
