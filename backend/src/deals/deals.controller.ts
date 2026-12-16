import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ChangeDealStageDto } from './dto/change-deal-stage.dto.js';
import { CreateDealDto } from './dto/create-deal.dto.js';
import { ListDealsQueryDto } from './dto/list-deals-query.dto.js';
import { UpdateDealDto } from './dto/update-deal.dto.js';
import { DealsService } from './deals.service.js';

@Controller('deals')
@Roles(Role.ADMIN, Role.SALES_REP)
export class DealsController {
  constructor(private readonly dealsService: DealsService) {}

  @Post()
  create(@Body() dto: CreateDealDto, @CurrentUser() user: AuthUser) {
    return this.dealsService.create(dto, user);
  }

  @Get()
  list(@Query() query: ListDealsQueryDto, @CurrentUser() user: AuthUser) {
    return this.dealsService.list(query, user);
  }

  @Get(':id')
  getOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dealsService.getOne(id, user);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDealDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dealsService.update(id, dto, user);
  }

  @Patch(':id/stage')
  changeStage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangeDealStageDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dealsService.changeStage(id, dto, user);
  }

  @Patch(':id/archive')
  archive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.dealsService.archive(id, user);
  }
}
