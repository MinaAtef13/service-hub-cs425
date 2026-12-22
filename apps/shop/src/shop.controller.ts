import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AddItemDto, CheckoutDto, CouponDto, ProductQuery, QuantityDto, RefundDto, ReviewDto } from './dto';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { ShopService } from './shop.service';

type AuthedRequest = { user: TokenUser };

@Controller()
@UseGuards(JwtAuthGuard)
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Public() @Get('public/health') health() { return { status: 'ok', service: 'shop' }; }
  @Public() @Get('public/stats') stats() { return this.shop.stats(); }
  @Public() @Get('public/products') search(@Query() query: ProductQuery) { return this.shop.search(query); }

  @Public() @Get('public/products/:id/reviews') reviews(@Param('id', ParseObjectIdPipe) id: string) { return this.shop.reviews(id); }
  @Post('products/:id/reviews')
  review(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: ReviewDto) { return this.shop.review(req.user.email, id, dto); }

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
  checkout(@Req() req: AuthedRequest, @Body() dto: CheckoutDto, @Headers('authorization') authorization?: string) {
    return this.shop.checkout(req.user.email, dto, authorization);
  }

  @Get('orders') orders(@Req() req: AuthedRequest) { return this.shop.listOrders(req.user.email); }
  @Get('orders/:id') order(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string) { return this.shop.order(req.user.email, id); }

  @Post('orders/:id/refund') @HttpCode(200)
  refund(@Req() req: AuthedRequest, @Param('id', ParseObjectIdPipe) id: string, @Body() dto: RefundDto, @Headers('authorization') authorization?: string) {
    return this.shop.refund(req.user.email, id, dto.reason, authorization);
  }
}
