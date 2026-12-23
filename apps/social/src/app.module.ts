import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';
import { NotificationsClient } from './notifications.client';
import { Content, ContentSchema, Friendship, FriendshipSchema, Post, PostSchema } from './schemas';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.SOCIAL_DATABASE_URL || 'mongodb://localhost:27017/social'),
    MongooseModule.forFeature([{ name: Post.name, schema: PostSchema }, { name: Friendship.name, schema: FriendshipSchema }, { name: Content.name, schema: ContentSchema }]),
  ],
  controllers: [SocialController, ContentController],
  providers: [SocialService, ContentService, NotificationsClient],
})
export class AppModule {}
