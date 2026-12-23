import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDocumentDto {
  @IsString() @IsNotEmpty() @MaxLength(150) title!: string;
  @IsString() content!: string;
  @IsOptional() @IsString() @MaxLength(100) projectId?: string;
}

export class UpdateDocumentDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) title?: string;
  @IsOptional() @IsString() content?: string;
  /** The version that the user opened; the change is refused if somebody saved a newer one. */
  @IsInt() version!: number;
}
