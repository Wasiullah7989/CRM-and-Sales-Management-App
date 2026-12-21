import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { CompatibleLlmProvider } from './compatible-llm.provider.js';

@Module({
  imports: [PrismaModule],
  controllers: [AiController],
  providers: [AiService, CompatibleLlmProvider],
})
export class AiModule {}
