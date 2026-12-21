import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsClient } from './notifications.client';
import { PaymentSandbox } from './payment.sandbox';
import { Cart, CartSchema, Order, OrderSchema, Product, ProductSchema } from './schemas';
import { ShopController } from './shop.controller';
import { ShopService } from './shop.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.SHOP_DATABASE_URL || 'mongodb://localhost:27017/shop'),
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema }, { name: Cart.name, schema: CartSchema }, { name: Order.name, schema: OrderSchema },
    ]),
  ],
  controllers: [ShopController],
  providers: [ShopService, PaymentSandbox, NotificationsClient],
})
export class AppModule {}
