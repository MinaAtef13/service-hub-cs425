import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { NotificationsClient } from './notifications.client';
import { Captcha, CaptchaSchema, User, UserSchema } from './user.schema';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.AUTH_DATABASE_URL || 'mongodb://localhost:27017/auth'),
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }, { name: Captcha.name, schema: CaptchaSchema }]),
  ],
  controllers: [AuthController],
  providers: [AuthService, MailService, NotificationsClient],
})
export class AppModule {}
