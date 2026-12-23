import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { CONTENT_KINDS, ContentKind } from './schemas';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class PostQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  /** Only posts of this user. */
  @IsOptional() @IsEmail() author?: string;
}
export class CreatePostDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) body!: string;
  @IsOptional() @IsString() image?: string;
}
export class UpdatePostDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) body!: string; }
export class CreateCommentDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(500) body!: string; }
export class FriendRequestDto { @IsEmail() email!: string; }
export class ReportPostDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(300) reason!: string; }
export class ModeratePostDto { @IsBoolean() hidden!: boolean; }

export class ContentQuery {
  @IsOptional() @IsIn(CONTENT_KINDS) kind?: ContentKind;
  @IsOptional() @IsIn(['true', 'false']) featured?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}
export class ManageContentQuery extends ContentQuery { @IsOptional() @IsIn(['draft', 'published']) status?: string; }
export class ContentDto {
  @IsIn(CONTENT_KINDS) kind!: ContentKind;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(150) title!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(300) summary!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(10_000) body!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(50) category?: string;
  @IsOptional() @IsBoolean() featured?: boolean;
  /** Data URL of a picture, or an empty text to remove it. */
  @IsOptional() @IsString() image?: string;
}
export class UpdateContentDto {
  @IsOptional() @IsIn(CONTENT_KINDS) kind?: ContentKind;
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(150) title?: string;
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(300) summary?: string;
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(10_000) body?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(50) category?: string;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsString() image?: string;
}
export class PublishDto { @IsOptional() @IsBoolean() notify?: boolean; }
