import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Channel, ChannelSchema } from './channel.schema';
import { ChatAdminGuard } from './chat-admin.guard';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { Message, MessageSchema } from './message.schema';
import { NotificationsClient } from './notifications.client';
import { PresenceClient } from './presence.client';
import { ProjectsClient } from './projects.client';
import { ResponseTimeInterceptor } from './response-time.interceptor';

/** Module: wires the chat database (its own MongoDB database "chat"), controller, service and clients. */
@Module({
  imports: [
    MongooseModule.forRoot(process.env.CHAT_DATABASE_URL || 'mongodb://localhost:27017/chat'),
    MongooseModule.forFeature([
      { name: Channel.name, schema: ChannelSchema },
      { name: Message.name, schema: MessageSchema },
    ]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ProjectsClient, PresenceClient, NotificationsClient, ResponseTimeInterceptor, ChatAdminGuard],
})
export class AppModule {}
