import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestTimingInterceptor } from './request-timing.interceptor';
import { AddMemberDto, CreateProjectDto, UpdateProjectDto } from './dto';
import { ProjectsService } from './projects.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestTimingInterceptor)
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'projects' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(@Query('memberId') memberId?: string) {
    return this.service.list(memberId);
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getById(id);
  }

  @Post()
  create(@Req() request: any, @Body() dto: CreateProjectDto) {
    return this.service.create(dto, request.user.email);
  }

  @Patch(':id')
  update(@Req() request: any, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateProjectDto) {
    return this.service.update(id, dto, request.user.email);
  }

  @Post(':id/members')
  addMember(@Req() request: any, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: AddMemberDto) {
    return this.service.addMember(id, dto.email, request.user.email);
  }
}
