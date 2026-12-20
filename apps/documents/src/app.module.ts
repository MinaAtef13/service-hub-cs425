import { Module } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { DocumentSchema, DocumentEntity } from './document.schema';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { RequestLogInterceptor } from './request-log.interceptor';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.DOCUMENTS_DATABASE_URL || 'mongodb://localhost:27017/documents'),
    MongooseModule.forFeature([{ name: DocumentEntity.name, schema: DocumentSchema }]),
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService, JwtAuthGuard, RequestLogInterceptor],
})
export class AppModule {}
