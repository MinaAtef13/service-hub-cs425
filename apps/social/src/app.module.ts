import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsClient } from './notifications.client';
import { Friendship, FriendshipSchema, Post, PostSchema } from './schemas';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.SOCIAL_DATABASE_URL || 'mongodb://localhost:27017/social'),
    MongooseModule.forFeature([{ name: Post.name, schema: PostSchema }, { name: Friendship.name, schema: FriendshipSchema }]),
  ],
  controllers: [SocialController],
  providers: [SocialService, NotificationsClient],
})
export class AppModule {}
