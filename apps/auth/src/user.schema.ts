import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/** `member` is a customer. Content managers edit content; administrators can do everything. */
export const ROLES = ['member', 'content_manager', 'admin'] as const;
export type Role = (typeof ROLES)[number];
export const ACCOUNT_STATUSES = ['active', 'suspended'] as const;
export const THEMES = ['light', 'dark'] as const;

export type UserDocument = HydratedDocument<User>;

/** A registered account. Only the scrypt hash of the password is stored. */
@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true }) email!: string;
  @Prop({ required: true, trim: true }) name!: string;
  @Prop({ default: '' }) phone!: string;
  @Prop({ default: '' }) bio!: string;
  /** Profile picture as a data URL (PNG or JPEG). */
  @Prop({ default: '' }) avatar!: string;
  @Prop({ type: String, required: true, enum: ROLES, default: 'member', index: true }) role!: Role;
  @Prop({ required: true, enum: ACCOUNT_STATUSES, default: 'active' }) status!: string;
  /** Design that is applied after login; empty means the user did not choose one. */
  @Prop({ default: '' }) theme!: string;
  @Prop({ type: Date, default: null }) lastLoginAt!: Date | null;
  createdAt!: Date;
  @Prop({ required: true }) passwordHash!: string;
  @Prop({ default: 0 }) failedLogins!: number;
  /** Part of every token. A password change increases it, which ends all older sessions. */
  @Prop({ default: 0 }) sessionVersion!: number;
  @Prop({ type: String, default: null }) resetTokenHash!: string | null;
  @Prop({ type: Date, default: null }) resetExpiresAt!: Date | null;
}
export const UserSchema = SchemaFactory.createForClass(User);

export type CaptchaDocument = HydratedDocument<Captcha>;

/** One single-use CAPTCHA challenge; MongoDB deletes it when it expires. */
@Schema({ collection: 'captchas' })
export class Captcha {
  @Prop({ required: true }) answer!: string;
  @Prop({ required: true, type: Date, expires: 0 }) expiresAt!: Date;
}
export const CaptchaSchema = SchemaFactory.createForClass(Captcha);
