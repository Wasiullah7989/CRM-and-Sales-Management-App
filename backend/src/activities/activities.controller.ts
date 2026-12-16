import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ActivitiesService } from './activities.service.js';
import { CreateActivityDto } from './dto/create-activity.dto.js';
import { ListActivitiesQueryDto } from './dto/list-activities-query.dto.js';

@Controller('activities')
@Roles(Role.ADMIN, Role.SALES_REP)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post()
  create(@Body() dto: CreateActivityDto, @CurrentUser() user: AuthUser) {
    return this.activitiesService.create(dto, user);
  }

  @Get()
  list(
    @Query() query: ListActivitiesQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.activitiesService.list(query, user);
  }
}
