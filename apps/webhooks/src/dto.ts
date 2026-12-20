import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsUrl,
  Max,
  Min,
} from 'class-validator';

export const MEETING_EVENTS = [
  'meeting.scheduled',
  'meeting.cancelled',
] as const;

export class CreateSubscriptionDto {
  @IsUrl({ require_protocol: true, require_tld: false })
  url!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(MEETING_EVENTS, { each: true })
  events!: string[];
}

export class DispatchDto {
  @IsIn(MEETING_EVENTS)
  event!: string;

  @IsObject()
  payload!: Record<string, unknown>;
}

export class DeliveriesQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}
