import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { Project, ProjectSchema } from './project.schema';
import { RequestTimingInterceptor } from './request-timing.interceptor';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.PROJECTS_DATABASE_URL || 'mongodb://localhost:27017/projects'),
    MongooseModule.forFeature([{ name: Project.name, schema: ProjectSchema }]),
    JwtModule.register({ secret: process.env.JWT_SECRET || 'development-only-secret' }),
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService, RequestTimingInterceptor, JwtAuthGuard],
})
export class AppModule {}
