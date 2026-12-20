import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { CreateDocumentDto, UpdateDocumentDto } from './dto';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';
import { DocumentsService } from './documents.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'documents' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(@Query('projectId') projectId?: string) {
    return this.service.list(projectId);
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  create(
    @Body() dto: CreateDocumentDto,
    @Req() request: AuthenticatedRequest,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.create(dto, request.user!.email, authorization);
  }

  @Patch(':id')
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateDocumentDto,
    @Req() request: AuthenticatedRequest,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.update(id, dto, request.user!.email, authorization);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.remove(id, request.user!.email, authorization);
  }
}
