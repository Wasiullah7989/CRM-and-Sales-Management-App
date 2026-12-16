import { IsOptional, IsUUID } from 'class-validator';

export class UpdateDealAssociationsDto {
  @IsOptional()
  @IsUUID()
  companyId?: string | null;

  @IsOptional()
  @IsUUID()
  contactId?: string | null;
}
