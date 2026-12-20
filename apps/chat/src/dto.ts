import { IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

/**
 * POST /chat/channels
 * Either a free-standing channel ({ name }) or a project channel ({ projectId }, name taken from the Projects Service).
 */
export class CreateChannelDto {
  @ValidateIf((dto: CreateChannelDto) => !dto.projectId)
  @IsString()
  @IsNotEmpty({ message: 'name is required when no projectId is given' })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsMongoId({ message: 'projectId must be a project id: 24 characters, 0-9 and a-f (leave it out for a normal channel)' })
  projectId?: string;
}

/** POST /chat/channels/:id/messages */
export class SendMessageDto {
  @IsString() @IsNotEmpty() @MaxLength(1000) body!: string;
}
