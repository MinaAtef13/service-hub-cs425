import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Every team service that sends notifications identifies itself with one of these. */
export const NOTIFICATION_SOURCES = [
  'tasks', 'projects', 'comments', 'chat', 'presence', 'documents', 'activity',
  'meetings', 'webhooks', 'polls', 'votes', 'timelogs', 'reports', 'shop', 'social', 'auth', 'system',
] as const;

export class CreateNotificationDto {
  @IsString() @IsNotEmpty() recipientId!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) message!: string;
  @IsOptional() @IsIn(NOTIFICATION_SOURCES) source?: string;
  @IsOptional() @IsString() link?: string;
}

export class BroadcastDto {
  @IsString() @IsNotEmpty() @MaxLength(300) message!: string;
  @IsOptional() @IsString() @MaxLength(300) link?: string;
}

export class ListNotificationsQuery {
  @IsOptional() @IsString() recipientId?: string;
  @IsOptional() @IsIn(['true', 'false']) unread?: string;
}
