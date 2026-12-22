import { Body, Controller, Get, Headers, HttpCode, Patch, Post, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ChangePasswordDto, DeleteAccountDto, ForgotDto, LoginDto, ResetDto, SignupDto, UpdateProfileDto } from './dto';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }
  @Post('signup') signup(@Body() dto: SignupDto) { return this.auth.signup(dto); }
  @Get('captcha') captcha() { return this.auth.newCaptcha(); }
  @Post('forgot-password') @HttpCode(200) forgot(@Body() dto: ForgotDto) { return this.auth.forgot(dto.email); }
  @Post('reset-password') @HttpCode(200) reset(@Body() dto: ResetDto) { return this.auth.reset(dto); }

  @Post('verify')
  verify(@Headers('authorization') authorization?: string) { return this.user(authorization); }

  // The gateway leaves /auth/* open, so these routes check the token themselves.
  @Get('profile')
  async profile(@Headers('authorization') authorization?: string) {
    return this.auth.profile((await this.user(authorization)).email);
  }

  @Patch('profile')
  async update(@Body() dto: UpdateProfileDto, @Headers('authorization') authorization?: string) {
    return this.auth.updateProfile((await this.user(authorization)).email, dto);
  }

  @Post('change-password') @HttpCode(200)
  async changePassword(@Body() dto: ChangePasswordDto, @Headers('authorization') authorization?: string) {
    return this.auth.changePassword((await this.user(authorization)).email, dto);
  }

  @Post('logout-all') @HttpCode(200)
  async logoutAll(@Headers('authorization') authorization?: string) { return this.auth.logoutAll((await this.user(authorization)).email); }

  @Post('delete-account') @HttpCode(200)
  async deleteAccount(@Body() dto: DeleteAccountDto, @Headers('authorization') authorization?: string) {
    return this.auth.deleteAccount((await this.user(authorization)).email, dto.password);
  }

  private user(authorization?: string) {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    return this.auth.verify(authorization.slice(7));
  }
}
