import { Body, Controller, Delete, Get, Param, Post, Query, Req, Sse, UseGuards, UseInterceptors } from '@nestjs/common';
import { MessageEvent } from '@nestjs/common';
import { interval, merge, Observable, map, filter, mergeMap, from } from 'rxjs';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestTimingInterceptor } from './request-timing.interceptor';
import { CreateCommentDto } from './dto';
import { CommentsService, CommentEvent } from './comments.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestTimingInterceptor)
export class CommentsController {
  constructor(private readonly service: CommentsService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'comments' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(@Query('projectId') projectId: string) {
    return this.service.list(projectId);
  }

  @Post()
  create(@Req() request: any, @Body() dto: CreateCommentDto) {
    const authorization = request.headers.authorization;
    return this.service.create(dto, request.user.email, authorization);
  }

  @Delete(':id')
  delete(@Req() request: any, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.delete(id, request.user.email);
  }

  @Sse('stream')
  stream(@Query('projectId') projectId: string): Observable<MessageEvent> {
    if (!projectId) throw new Error('projectId is required');
    const sent = new Set<string>();
    let lastSeen = new Date();
    const live = this.service.commentEvents.pipe(
      filter((event) => event.type === 'comment.created' && (event.data as any).projectId === projectId),
      map((event): MessageEvent => {
        const id = String((event.data as any)._id);
        sent.add(id);
        const createdAt = new Date((event.data as any).createdAt || Date.now());
        if (createdAt > lastSeen) lastSeen = createdAt;
        return { type: event.type, data: event.data as object };
      }),
    );
    const heartbeat = interval(15000).pipe(map((): MessageEvent => ({ type: 'ping', data: { now: new Date().toISOString() } })));
    const recovery = interval(3000).pipe(
      mergeMap(async (): Promise<MessageEvent[]> => {
        const latest = await this.service.pollSince(projectId, lastSeen);
        return latest
          .filter((comment) => {
            const id = String(comment._id);
            if (sent.has(id)) return false;
            sent.add(id);
            return true;
          })
          .map((comment): MessageEvent => {
            const createdAt = new Date(comment.createdAt || Date.now());
            if (createdAt > lastSeen) lastSeen = createdAt;
            return { type: 'comment.created', data: comment };
          });
      }),
      mergeMap((events) => from(events)),
    );
    return merge(live, heartbeat, recovery);
  }
}
