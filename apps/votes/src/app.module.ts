import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Ballot, BallotSchema } from './ballot.schema';
import { PollsClient } from './polls.client';
import { VotesController } from './votes.controller';
import { VotesService } from './votes.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.VOTES_DATABASE_URL || 'mongodb://localhost:27017/votes'),
    MongooseModule.forFeature([{ name: Ballot.name, schema: BallotSchema }]),
  ],
  controllers: [VotesController],
  providers: [VotesService, PollsClient],
})
export class AppModule {}
