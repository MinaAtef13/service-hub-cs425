import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength,
} from 'class-validator';

export const POLL_STATUSES = ['open', 'closed'] as const;

/** POST /polls body. */
export class CreatePollDto {
  @IsString() @IsNotEmpty() @MaxLength(200)
  question!: string;

  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(6)
  @IsString({ each: true }) @IsNotEmpty({ each: true }) @MaxLength(100, { each: true })
  options!: string[];

  /** Optional link to a project (Projects Service). Stored as a plain string. */
  @IsOptional() @IsString() @MaxLength(64)
  projectId?: string;
}

/** GET /polls query string. */
export class ListPollsQuery {
  @IsOptional() @IsIn(POLL_STATUSES) status?: 'open' | 'closed';
  /** "true" = only polls created by the logged-in user. */
  @IsOptional() @IsIn(['true', 'false']) mine?: string;
  @IsOptional() @IsString() projectId?: string;
}
