import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, Patch, Post, Put, Query, Req, StreamableFile, UseGuards } from '@nestjs/common';
import { AddItemDto, CatalogueQuery, CheckoutDto, CommentDto, CouponDto, ProductQuery, QuantityDto, RefundDto, ReportDto, ReviewDto } from './dto';
import { FeedbackService } from './feedback.service';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { ShopService } from './shop.service';

type AuthedRequest = { user: TokenUser };

@Controller()
@UseGuards(JwtAuthGuard)
export class ShopController {
  constructor(private readonly shop: ShopService, private readonly feedback: FeedbackService) {}

  @Public() @Get('public/health') health() { return { status: 'ok', service: 'shop' }; }
  @Public() @Get('public/stats') stats() { return this.shop.stats(); }
  @Public() @Get('public/products') search(@Query() query: ProductQuery) { return this.shop.search(query); }

  @Public() @Get('public/catalogue') catalogue(@Query() query: CatalogueQuery) { return this.shop.catalogue(query); }
  @Public() @Get('public/categories') categories() { return this.shop.publicCategories(); }
  @Public() @Get('public/highlights') highlights() { return this.shop.highlights(); }
  @Public() @Get('public/products/:id') listing(@Param('id', ParseObjectIdPipe) id: string) { return this.shop.listing(id); }
  /** The link contains the time of the last change, so the browser may keep the picture. */
  @Public() @Get('public/products/:id/image') @Header('Cache-Control', 'public, max-age=86400')
  async image(@Param('id', ParseObjectIdPipe) id: string) {
    const { type, data } = await this.shop.image(id);
    return new StreamableFile(data, { type, length: data.length });
  }

  @Public() @Get('public/products/:id/reviews') reviews(@Param('id', ParseObjectIdPipe) id: string) { return this.feedback.reviews(id); }
  @Public() @Get('public/products/:id/comments') comments(@Param('id', ParseObjectIdPipe) id: string) { return this.feedback.listComments(id); }
  @Post('products/:id/reviews')
  review(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReviewDto) { return this.feedback.review(req.user.email, id, dto); }
  @Patch('reviews/:id') updateReview(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReviewDto) { return this.feedback.updateReview(req.user.email, id, dto); }
  @Delete('reviews/:id') deleteReview(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.feedback.deleteReview(req.user.email, id); }

  @Post('products/:id/comments')
  comment(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: CommentDto) { return this.feedback.comment(req.user.email, id, dto.body); }
  @Patch('comments/:id') updateComment(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: CommentDto) { return this.feedback.updateComment(req.user.email, id, dto.body); }
  @Delete('comments/:id') deleteComment(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.feedback.deleteComment(req.user.email, id); }

  @Post('products/:id/like') @HttpCode(200) like(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.feedback.toggleLike(req.user.email, id); }
  @Get('products/:id/mine') mine(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.feedback.mine(req.user.email, id); }
  @Get('activity') activity(@Req() req: AuthedRequest) { return this.feedback.activity(req.user.email); }
  @Post('reports') report(@Req() req: AuthedRequest, @Body() dto: ReportDto) { return this.feedback.report(req.user.email, dto); }

  @Get('wishlist') wishlist(@Req() req: AuthedRequest) { return this.shop.wishlist(req.user.email); }
  @Put('wishlist/:id') wish(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.shop.wish(req.user.email, id); }
  @Delete('wishlist/:id') unwish(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.shop.unwish(req.user.email, id); }

  @Post('cart/coupon') @HttpCode(200)
  coupon(@Req() req: AuthedRequest, @Body() dto: CouponDto) { return this.shop.applyCoupon(req.user.email, dto.code); }
  @Delete('cart/coupon') dropCoupon(@Req() req: AuthedRequest) { return this.shop.removeCoupon(req.user.email); }
  @Delete('cart') clear(@Req() req: AuthedRequest) { return this.shop.clearCart(req.user.email); }

  @Get('cart') cart(@Req() req: AuthedRequest) { return this.shop.cart(req.user.email); }

  @Post('cart/items')
  add(@Req() req: AuthedRequest, @Body() dto: AddItemDto) { return this.shop.addItem(req.user.email, dto.productId, dto.quantity); }

  @Patch('cart/items/:productId')
  setQuantity(@Req() req: AuthedRequest, @Param('productId', ParseObjectIdPipe) id: string, @Body() dto: QuantityDto) {
    return this.shop.setItem(req.user.email, id, dto.quantity);
  }

  @Delete('cart/items/:productId')
  remove(@Req() req: AuthedRequest, @Param('productId', ParseObjectIdPipe) id: string) { return this.shop.removeItem(req.user.email, id); }

  @Post('orders')
  checkout(@Req() req: AuthedRequest, @Body() dto: CheckoutDto, @Headers('authorization') authorization?: string, @Headers('idempotency-key') key?: string) {
    return this.shop.checkout(req.user.email, dto, authorization, key?.slice(0, 100));
  }

  @Get('orders') orders(@Req() req: AuthedRequest) { return this.shop.listOrders(req.user.email); }
  @Get('orders/:id') order(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.shop.order(req.user.email, id); }

  @Post('orders/:id/refund') @HttpCode(200)
  refund(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: RefundDto, @Headers('authorization') authorization?: string) {
    return this.shop.refund(req.user.email, id, dto.reason, authorization);
  }

  @Post('orders/:id/cancel') @HttpCode(200)
  cancel(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) { return this.shop.cancel(req.user.email, id, authorization); }

  @Post('orders/:id/verify-payment') @HttpCode(200)
  verify(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) { return this.shop.verifyPayment(req.user.email, id, authorization); }

  @Get('payments') payments(@Req() req: AuthedRequest) { return this.shop.listPayments(req.user.email); }
}
