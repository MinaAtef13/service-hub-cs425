import { IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class StartTimeDto {
  @IsMongoId()
  taskId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  note?: string;
}
