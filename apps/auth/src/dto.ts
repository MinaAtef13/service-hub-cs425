import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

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
  @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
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
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) name?: string;
  @IsOptional() @Matches(/^(\+?[0-9 ]{7,20})?$/, { message: 'phone must be 7 to 20 digits' }) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) bio?: string;
  @IsOptional() @IsString() avatar?: string;
}
