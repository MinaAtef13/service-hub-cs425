import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { Comment, CommentSchema } from './comment.schema';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestTimingInterceptor } from './request-timing.interceptor';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.COMMENTS_DATABASE_URL || 'mongodb://localhost:27017/comments'),
    MongooseModule.forFeature([{ name: Comment.name, schema: CommentSchema }]),
    JwtModule.register({ secret: process.env.JWT_SECRET || 'development-only-secret' }),
  ],
  controllers: [CommentsController],
  providers: [CommentsService, JwtAuthGuard, RequestTimingInterceptor],
})
export class AppModule {}
