import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { DealAssociationsController } from './deal-associations.controller.js';
import { DealAssociationsService } from './deal-associations.service.js';
import { DealsController } from './deals.controller.js';
import { DealsService } from './deals.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [DealsController, DealAssociationsController],
  providers: [DealsService, DealAssociationsService],
})
export class DealsModule {}
