import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * POST /presence/heartbeat
 * The user comes from the token; the body is optional and may describe the client.
 * (When the body is empty, the request's User-Agent header is used.)
 */
export class HeartbeatDto {
  @IsOptional() @IsString() @MaxLength(300) userAgent?: string;
}
