import { Transform } from 'class-transformer';
import { IsOptional, Matches } from 'class-validator';

function normalizeDate(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export class DashboardQueryDto {
  @Transform(({ value }: { value: unknown }) => normalizeDate(value))
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @Transform(({ value }: { value: unknown }) => normalizeDate(value))
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}
