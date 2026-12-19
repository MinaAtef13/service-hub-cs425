import { Body, Controller, Get, Headers, Param, Patch, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { CreateTaskDto, UpdateTaskDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';
import { TaskGateway } from './task.gateway';
import { TasksService } from './tasks.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class TasksController {
  constructor(private readonly service: TasksService, private readonly gateway: TaskGateway) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'tasks' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(@Query('projectId') projectId?: string, @Query('ownerId') ownerId?: string) {
    return this.service.list({ projectId, ownerId });
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  async create(@Body() dto: CreateTaskDto, @Headers('authorization') authorization?: string) {
    const task = await this.service.create(dto, authorization);
    this.gateway.publish('task.created', task);
    return task;
  }

  @Patch(':id')
  async update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateTaskDto) {
    const task = await this.service.update(id, dto);
    this.gateway.publish('task.updated', task);
    return task;
  }
}
