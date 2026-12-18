import { Body, Controller, Post } from '@nestjs/common'; import { AuthService, LoginDto } from './auth.service';
@Controller() export class AuthController { constructor(private readonly auth: AuthService) {} @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); } }
