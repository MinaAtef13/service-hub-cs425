import { Transform } from 'class-transformer';
import { IsEmail, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

/**
 * POST /chat/channels
 * Either a free-standing channel ({ name }) or a project channel ({ projectId }, name taken from the Projects Service).
 */
export class CreateChannelDto {
  @ValidateIf((dto: CreateChannelDto) => !dto.projectId)
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'name is required when no projectId is given' })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsMongoId({ message: 'projectId must be a project id: 24 characters, 0-9 and a-f (leave it out for a normal channel)' })
  projectId?: string;
}

/** POST /chat/channels/:id/messages */
export class SendMessageDto {
  // Trimmed before validation, so a message of only spaces is refused with 400 instead of failing in MongoDB.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @IsNotEmpty() @MaxLength(1000) body!: string;
}

/** Admin only: POST /chat/channels/:id/kick, /unkick and /unmute */
export class ModerationTargetDto {
  @IsEmail({}, { message: 'email must be the email of the user' }) email!: string;
}

/** Admin only: POST /chat/channels/:id/mute */
export class MuteUserDto extends ModerationTargetDto {
  @IsInt() @Min(1) @Max(1440, { message: 'minutes must be from 1 to 1440 (one day)' }) minutes!: number;
}
