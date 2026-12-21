import { Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AiService } from './ai.service.js';

@Controller('leads/:id/ai')
@Roles(Role.ADMIN, Role.SALES_REP)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('summary')
  summarize(
    @Param('id', new ParseUUIDPipe()) leadId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.aiService.generateSummary(leadId, user);
  }

  @Post('email-draft')
  draftEmail(
    @Param('id', new ParseUUIDPipe()) leadId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.aiService.generateEmailDraft(leadId, user);
  }
}
