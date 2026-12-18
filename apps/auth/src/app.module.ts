import { Module } from '@nestjs/common'; import { MongooseModule } from '@nestjs/mongoose'; import { AuthController } from './auth.controller'; import { AuthService } from './auth.service';
@Module({ imports:[MongooseModule.forRoot(process.env.AUTH_DATABASE_URL || 'mongodb://localhost:27017/auth')], controllers:[AuthController], providers:[AuthService] }) export class AppModule {}
