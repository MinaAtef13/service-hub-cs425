import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class PostQuery { @IsOptional() @IsString() @MaxLength(100) q?: string; }
export class CreatePostDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) body!: string;
  @IsOptional() @IsString() image?: string;
}
export class UpdatePostDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) body!: string; }
export class CreateCommentDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(500) body!: string; }
export class FriendRequestDto { @IsEmail() email!: string; }
