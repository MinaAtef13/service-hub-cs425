import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminListingQuery, AdminOrderQuery, AdminPaymentQuery, CategoryDto, ListingDto, ModerationDto, ModerationQuery, OrderStatusDto, UpdateListingDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Roles, RolesGuard } from './roles.guard';

/** Everything below /shop/admin. Content managers may only moderate reviews and comments. */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats') stats() { return this.admin.stats(); }

  @Get('products') listings(@Query() query: AdminListingQuery) { return this.admin.listListings(query); }
  @Post('products') create(@Body() dto: ListingDto) { return this.admin.createListing(dto); }
  @Patch('products/:id') update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateListingDto) { return this.admin.updateListing(id, dto); }
  @Delete('products/:id') remove(@Param('id', ParseObjectIdPipe) id: string) { return this.admin.deleteListing(id); }

  @Post('categories') createCategory(@Body() dto: CategoryDto) { return this.admin.createCategory(dto); }
  @Patch('categories/:id') updateCategory(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: CategoryDto) { return this.admin.updateCategory(id, dto); }
  @Delete('categories/:id') deleteCategory(@Param('id', ParseObjectIdPipe) id: string) { return this.admin.deleteCategory(id); }

  @Get('orders') orders(@Query() query: AdminOrderQuery) { return this.admin.listOrders(query); }
  @Patch('orders/:id')
  setOrder(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: OrderStatusDto, @Headers('authorization') authorization?: string) { return this.admin.setOrderStatus(id, dto, authorization); }
  @Get('payments') payments(@Query() query: AdminPaymentQuery) { return this.admin.listPayments(query); }

  @Get('reviews') @Roles('admin', 'content_manager') reviews(@Query() query: ModerationQuery) { return this.admin.listTexts('reviews', query); }
  @Get('comments') @Roles('admin', 'content_manager') comments(@Query() query: ModerationQuery) { return this.admin.listTexts('comments', query); }
  @Patch('reviews/:id') @Roles('admin', 'content_manager')
  moderateReview(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModerationDto) { return this.admin.moderate('reviews', id, dto.status); }
  @Patch('comments/:id') @Roles('admin', 'content_manager')
  moderateComment(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModerationDto) { return this.admin.moderate('comments', id, dto.status); }
}
