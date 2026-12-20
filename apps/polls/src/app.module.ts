import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsClient } from './notifications.client';
import { Poll, PollSchema } from './poll.schema';
import { PollsController } from './polls.controller';
import { PollsService } from './polls.service';
import { VotesClient } from './votes.client';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.POLLS_DATABASE_URL || 'mongodb://localhost:27017/polls'),
    MongooseModule.forFeature([{ name: Poll.name, schema: PollSchema }]),
  ],
  controllers: [PollsController],
  providers: [PollsService, VotesClient, NotificationsClient],
})
export class AppModule {}
