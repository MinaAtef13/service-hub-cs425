import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CreateCommentDto, CreatePostDto, FriendRequestDto, PostQuery, ReportPostDto, UpdatePostDto } from './dto';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { SocialService } from './social.service';

type AuthedRequest = { user: TokenUser };

@Controller()
@UseGuards(JwtAuthGuard)
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Public() @Get('public/health') health() { return { status: 'ok', service: 'social' }; }
  @Public() @Get('public/stats') stats() { return this.social.stats(); }

  @Get('posts') list(@Query() query: PostQuery) { return this.social.listPosts(query.q, query.author); }
  @Post('posts') create(@Req() req: AuthedRequest, @Body() dto: CreatePostDto) { return this.social.createPost(req.user.email, dto); }

  @Patch('posts/:id')
  update(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdatePostDto) {
    return this.social.updatePost(id, req.user.email, dto.body);
  }

  @Delete('posts/:id')
  remove(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.social.deletePost(id, req.user.email); }

  @Post('posts/:id/like') @HttpCode(200)
  like(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) {
    return this.social.toggleLike(id, req.user.email, authorization);
  }

  @Post('posts/:id/report') @HttpCode(200)
  report(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReportPostDto) { return this.social.reportPost(id, req.user.email, dto.reason); }

  @Post('posts/:id/comments')
  comment(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: CreateCommentDto, @Headers('authorization') authorization?: string) {
    return this.social.comment(id, req.user.email, dto.body, authorization);
  }

  @Delete('posts/:id/comments/:commentId')
  removeComment(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Param('commentId', ParseObjectIdPipe) commentId: string) {
    return this.social.deleteComment(id, commentId, req.user.email);
  }

  @Get('friends') friends(@Req() req: AuthedRequest) { return this.social.friends(req.user.email); }

  @Post('friends')
  request(@Req() req: AuthedRequest, @Body() dto: FriendRequestDto, @Headers('authorization') authorization?: string) {
    return this.social.requestFriend(req.user.email, dto.email, authorization);
  }

  @Post('friends/:id/accept') @HttpCode(200)
  accept(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) {
    return this.social.accept(req.user.email, id, authorization);
  }

  @Delete('friends/:id')
  unfriend(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.social.remove(req.user.email, id); }
}
