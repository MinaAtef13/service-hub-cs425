import { IsMongoId, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCommentDto {
  @IsMongoId()
  projectId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  body!: string;
}
