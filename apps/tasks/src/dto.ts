import { Transform } from 'class-transformer';
import { IsIn, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const TASK_STATUSES = ['todo', 'doing', 'done'] as const;

export class CreateTaskDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @IsNotEmpty() @MaxLength(120) title!: string;
  @IsString() @IsNotEmpty() ownerId!: string;
  /** Optional link to a project in the Projects Service (houssenii). */
  @IsOptional() @IsMongoId() projectId?: string;
}

export class UpdateTaskDto {
  @IsIn(TASK_STATUSES) status!: string;
}
