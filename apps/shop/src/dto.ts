import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDefined, IsEmail, IsIn, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { LISTING_STATUSES, LISTING_TYPES, ORDER_STATUSES } from './schemas';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const MAX_PRICE = 100_000_00;

export class ProductQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(50) category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @IsOptional() @IsIn(['name', 'price_asc', 'price_desc', 'rating']) sort?: string;
  @IsOptional() @IsIn(LISTING_TYPES) type?: string;
  @IsOptional() @IsIn(['true', 'false']) inStock?: string;
  @IsOptional() @IsIn(['true', 'false']) onSale?: string;
  @IsOptional() @IsIn(['true', 'false']) featured?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) minRating?: number;
}
export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
export class CatalogueQuery extends ProductQuery {
  /** Two more than the older list of products, which keeps its documented values. */
  @IsOptional() @IsIn(['name', 'price_asc', 'price_desc', 'rating', 'newest', 'bestselling']) declare sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}
export class CouponDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(30) code!: string; }
export class ReviewDto {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(500) body!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(100) title?: string;
}
export class CommentDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(500) body!: string; }
export class ReportDto {
  @IsIn(['review', 'comment']) kind!: 'review' | 'comment';
  @IsMongoId() targetId!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(300) reason!: string;
}
export class QuantityDto { @IsInt() @Min(1) @Max(20) quantity!: number; }
export class AddItemDto extends QuantityDto { @IsMongoId() productId!: string; }

export class CardDto {
  @Matches(/^\d{13,19}$/, { message: 'card number must be 13 to 19 digits' }) number!: string;
  @IsInt() @Min(1) @Max(12) expMonth!: number;
  @IsInt() @Min(2000) @Max(2100) expYear!: number;
  @Matches(/^\d{3,4}$/, { message: 'CVC must be 3 or 4 digits' }) cvc!: string;
}
/** Needed when the order holds a physical product; checked by the service, which knows the cart. */
export class CustomerDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @Trim() @Matches(/^\+?(?: *[0-9]){7,20}$/, { message: 'phone must be 7 to 20 digits' }) phone!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(500) notes?: string;
}
export class CheckoutDto {
  @IsIn(['card', 'paypal']) method!: 'card' | 'paypal';
  @ValidateIf((dto: CheckoutDto) => dto.method === 'card') @IsDefined() @ValidateNested() @Type(() => CardDto) card?: CardDto;
  @ValidateIf((dto: CheckoutDto) => dto.method === 'paypal') @IsEmail() paypalEmail?: string;
  @IsOptional() @ValidateNested() @Type(() => CustomerDto) customer?: CustomerDto;
}
export class RefundDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(300) reason!: string; }


// ---------- administration ----------

export class ListingDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) description!: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(50) category!: string;
  @IsIn(LISTING_TYPES) type!: string;
  @IsInt() @Min(0) @Max(MAX_PRICE) price!: number;
  @IsOptional() @IsInt() @Min(1) @Max(MAX_PRICE) originalPrice?: number | null;
  /** null: no limit (services only). */
  @IsOptional() @IsInt() @Min(0) @Max(100_000) stock?: number | null;
  @IsOptional() @IsBoolean() available?: boolean;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsIn(LISTING_STATUSES) status?: string;
  /** Data URL of a picture, or an empty text to remove it. */
  @IsOptional() @IsString() image?: string;
}
export class UpdateListingDto {
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(2000) description?: string;
  @IsOptional() @Trim() @IsString() @IsNotEmpty() @MaxLength(50) category?: string;
  @IsOptional() @IsIn(LISTING_TYPES) type?: string;
  @IsOptional() @IsInt() @Min(0) @Max(MAX_PRICE) price?: number;
  @IsOptional() @IsInt() @Min(1) @Max(MAX_PRICE) originalPrice?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(100_000) stock?: number | null;
  @IsOptional() @IsBoolean() available?: boolean;
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsIn(LISTING_STATUSES) status?: string;
  @IsOptional() @IsString() image?: string;
}
export class AdminListingQuery extends CatalogueQuery { @IsOptional() @IsIn(LISTING_STATUSES) status?: string; }
export class CategoryDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(50) name!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(300) description?: string;
}
export class AdminOrderQuery extends PageQuery {
  @IsOptional() @IsIn(ORDER_STATUSES) orderStatus?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
}
export class AdminPaymentQuery extends PageQuery { @IsOptional() @IsIn(['succeeded', 'pending', 'failed', 'cancelled', 'refunded']) status?: string; }
export class OrderStatusDto { @IsIn(['processing', 'completed', 'cancelled']) orderStatus!: 'processing' | 'completed' | 'cancelled'; }
export class ModerationQuery extends PageQuery { @IsOptional() @IsIn(['true', 'false']) reported?: string; }
export class ModerationDto { @IsIn(['visible', 'hidden']) status!: 'visible' | 'hidden'; }
