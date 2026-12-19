import { Body, Controller, Headers, Post, UnauthorizedException } from '@nestjs/common'; import { AuthService, LoginDto } from './auth.service';
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @Post('verify')
  verify(@Headers('authorization') authorization?: string) {
    if (!authorization?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    return this.auth.verify(authorization.slice(7));
  }
}
