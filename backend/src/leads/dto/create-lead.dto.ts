import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { LeadStatus, Priority, Source } from '../../generated/prisma/client.js';

const normalizeOptionalText = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export class CreateLeadDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.trim().length > 0
        ? value.trim().toLowerCase()
        : null
      : value,
  )
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string | null;

  @Transform(normalizeOptionalText)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(Source)
  source?: Source;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(Priority)
  priority?: Priority;

  @Transform(normalizeOptionalText)
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string | null;

  @IsOptional()
  @IsUUID()
  companyId?: string | null;

  @IsOptional()
  @IsUUID()
  contactId?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsUUID()
  ownerId?: string;
}
