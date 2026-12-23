import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, Patch, Post, Query, Req, StreamableFile, UseGuards } from '@nestjs/common';
import { ContentService } from './content.service';
import { ContentDto, ContentQuery, ManageContentQuery, ModeratePostDto, PublishDto, UpdateContentDto } from './dto';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { Roles, RolesGuard } from './roles.guard';
import { SocialService } from './social.service';

type AuthedRequest = { user: TokenUser };

/** Public news pages, and the management of content and reported posts below /social/admin. */
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'content_manager')
export class ContentController {
  constructor(private readonly content: ContentService, private readonly social: SocialService) {}

  @Public() @Roles() @Get('public/content') list(@Query() query: ContentQuery) { return this.content.list(query); }
  @Public() @Roles() @Get('public/content/:slug') read(@Param('slug') slug: string) { return this.content.bySlug(slug); }
  @Public() @Roles() @Get('public/content/:id/image') @Header('Cache-Control', 'public, max-age=86400')
  async image(@Param('id', ParseObjectIdPipe) id: string) {
    const { type, data } = await this.content.image(id);
    return new StreamableFile(data, { type, length: data.length });
  }

  @Get('admin/stats') stats() { return this.content.stats(); }
  @Get('admin/content') manage(@Query() query: ManageContentQuery) { return this.content.list(query, false); }
  @Get('admin/content/:id') one(@Param('id', ParseObjectIdPipe) id: string) { return this.content.one(id); }
  @Post('admin/content') create(@Req() req: AuthedRequest, @Body() dto: ContentDto) { return this.content.create(req.user.email, dto); }
  @Patch('admin/content/:id') update(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateContentDto) { return this.content.update(id, req.user.email, dto); }
  @Delete('admin/content/:id') remove(@Param('id', ParseObjectIdPipe) id: string) { return this.content.remove(id); }

  @Post('admin/content/:id/publish') @HttpCode(200)
  publish(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: PublishDto, @Headers('authorization') authorization?: string) {
    return this.content.publish(id, req.user.email, dto.notify === true, authorization);
  }
  @Post('admin/content/:id/unpublish') @HttpCode(200)
  unpublish(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.content.unpublish(id, req.user.email); }

  @Get('admin/posts') reported() { return this.social.reportedPosts(); }
  @Patch('admin/posts/:id') moderate(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModeratePostDto) { return this.social.moderatePost(id, dto.hidden); }
}
