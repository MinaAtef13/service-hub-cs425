import { Transform, Type } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ACCOUNT_STATUSES, ROLES, Role, THEMES } from './user.schema';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

const STRONG = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const STRONG_MESSAGE = 'password must be 8 to 72 characters with at least one letter and one digit';

export class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(6) password!: string;
  @IsOptional() @IsString() captchaId?: string;
  @IsOptional() @IsString() captchaAnswer?: string;
}
export class SignupDto {
  @IsEmail() email!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @IsString() @Matches(STRONG, { message: STRONG_MESSAGE }) password!: string;
  @IsString() @IsNotEmpty() captchaId!: string;
  @IsString() @IsNotEmpty() captchaAnswer!: string;
}
export class ForgotDto { @IsEmail() email!: string; }
export class ResetDto {
  @IsString() @IsNotEmpty() token!: string;
  @IsString() @Matches(STRONG, { message: STRONG_MESSAGE }) password!: string;
}
export class ChangePasswordDto {
  @IsString() currentPassword!: string;
  @IsString() @Matches(STRONG, { message: STRONG_MESSAGE }) newPassword!: string;
}
export class DeleteAccountDto { @IsString() password!: string; }
export class UpdateProfileDto {
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(80) name?: string;
  /** Counts digits only: spaces between them are allowed but are no digits. */
  @IsOptional() @Trim() @Matches(/^(\+?(?: *[0-9]){7,20})?$/, { message: 'phone must be 7 to 20 digits' }) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) bio?: string;
  @IsOptional() @IsString() avatar?: string;
  @IsOptional() @IsIn(THEMES) theme?: string;
}

export class UserQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(ROLES) role?: Role;
  @IsOptional() @IsIn(ACCOUNT_STATUSES) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
export class ManageUserDto {
  @IsOptional() @IsIn(ROLES) role?: Role;
  @IsOptional() @IsIn(ACCOUNT_STATUSES) status?: string;
}
