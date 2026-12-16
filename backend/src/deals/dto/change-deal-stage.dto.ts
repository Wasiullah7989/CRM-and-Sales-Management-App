import { DealStage } from '../../generated/prisma/client.js';
import { IsEnum } from 'class-validator';

export class ChangeDealStageDto {
  @IsEnum(DealStage)
  stage!: DealStage;
}
