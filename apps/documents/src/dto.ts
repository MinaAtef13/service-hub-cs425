import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDocumentDto {
  @IsString() @IsNotEmpty() @MaxLength(150) title!: string;
  @IsString() content!: string;
  @IsOptional() @IsString() @MaxLength(100) projectId?: string;
}

export class UpdateDocumentDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) title?: string;
  @IsOptional() @IsString() content?: string;
}
