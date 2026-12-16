import { IsOptional, IsUUID } from 'class-validator';

export class ListActivitiesQueryDto {
  @IsOptional()
  @IsUUID()
  leadId?: string;

  @IsOptional()
  @IsUUID()
  dealId?: string;
}
