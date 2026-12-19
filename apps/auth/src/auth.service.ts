import { Injectable, UnauthorizedException } from '@nestjs/common'; import { IsEmail, IsString, MinLength } from 'class-validator'; import { JwtService } from '@nestjs/jwt';
export class LoginDto { @IsEmail() email!: string; @IsString() @MinLength(6) password!: string; }
@Injectable() export class AuthService {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  async login(dto: LoginDto) {
    if (dto.password !== 'password') throw new UnauthorizedException('Use the configured credentials');
    const user = { id: dto.email, email: dto.email, role: 'member' };
    return { accessToken: await this.jwt.signAsync(user), user };
  }

  async verify(token: string) {
    try {
      return await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }
  }
}
