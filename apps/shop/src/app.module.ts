import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { FeedbackService } from './feedback.service';
import { NotificationsClient } from './notifications.client';
import { PaymentProvider } from './payment.provider';
import { PaymentSandbox } from './payment.sandbox';
import {
  Cart, CartSchema, Category, CategorySchema, ListingComment, ListingCommentSchema, Order, OrderSchema, Payment, PaymentSchema,
  Product, ProductSchema, Report, ReportSchema, Review, ReviewSchema, Wishlist, WishlistSchema,
} from './schemas';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';

/** Only the sandbox exists. Another name stops the start, so nobody believes that real payments work. */
function createPaymentProvider(): PaymentProvider {
  const name = process.env.PAYMENT_PROVIDER || 'sandbox';
  if (name !== 'sandbox') throw new Error(`PAYMENT_PROVIDER "${name}" is not implemented`);
  return new PaymentSandbox();
}

@Module({
  imports: [
    MongooseModule.forRoot(process.env.SHOP_DATABASE_URL || 'mongodb://localhost:27017/shop'),
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema }, { name: Category.name, schema: CategorySchema }, { name: Cart.name, schema: CartSchema },
      { name: Order.name, schema: OrderSchema }, { name: Payment.name, schema: PaymentSchema }, { name: Review.name, schema: ReviewSchema },
      { name: ListingComment.name, schema: ListingCommentSchema }, { name: Report.name, schema: ReportSchema }, { name: Wishlist.name, schema: WishlistSchema },
    ]),
  ],
  controllers: [ShopController, AdminController],
  providers: [ShopService, FeedbackService, AdminService, NotificationsClient, { provide: PaymentProvider, useFactory: createPaymentProvider }],
})
export class AppModule {}
