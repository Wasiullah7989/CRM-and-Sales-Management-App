import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { DealAssociationsController } from './deal-associations.controller.js';
import { DealAssociationsService } from './deal-associations.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [DealAssociationsController],
  providers: [DealAssociationsService],
})
export class DealsModule {}
