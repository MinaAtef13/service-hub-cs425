import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProjectsClient } from './projects.client';
import { RequestLogInterceptor } from './request-log.interceptor';
import { TaskGateway } from './task.gateway';
import { Task, TaskSchema } from './task.schema';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.TASKS_DATABASE_URL || 'mongodb://localhost:27017/tasks'),
    MongooseModule.forFeature([{ name: Task.name, schema: TaskSchema }]),
  ],
  controllers: [TasksController],
  providers: [TasksService, TaskGateway, RequestLogInterceptor, ProjectsClient],
})
export class AppModule {}
