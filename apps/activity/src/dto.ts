import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateActivityDto {
  @IsString() @IsNotEmpty() @MaxLength(100) type!: string;
  @IsString() @IsNotEmpty() @MaxLength(254) actorId!: string;
  @IsString() @IsNotEmpty() @MaxLength(500) summary!: string;
  @IsOptional() @IsString() @MaxLength(500) link?: string;
}
