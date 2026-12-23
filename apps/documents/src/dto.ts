import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Spaces around a title are removed first, so a title of only spaces counts as empty. */
const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class CreateDocumentDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(150) title!: string;
  @IsString() content!: string;
  @IsOptional() @IsString() @MaxLength(100) projectId?: string;
}

export class UpdateDocumentDto {
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(150) title?: string;
  @IsOptional() @IsString() content?: string;
  /** The version that the user opened; the change is refused if somebody saved a newer one. */
  @IsInt() version!: number;
}
