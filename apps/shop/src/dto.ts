import { Transform, Type } from 'class-transformer';
import { IsDefined, IsEmail, IsIn, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';

export class ProductQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(50) category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPrice?: number;
  @IsOptional() @IsIn(['name', 'price_asc', 'price_desc', 'rating']) sort?: string;
}
const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export class CouponDto { @Trim() @IsString() @IsNotEmpty() @MaxLength(30) code!: string; }
export class ReviewDto {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(500) body!: string;
}
export class QuantityDto { @IsInt() @Min(1) @Max(20) quantity!: number; }
export class AddItemDto extends QuantityDto { @IsMongoId() productId!: string; }

export class CardDto {
  @Matches(/^\d{13,19}$/, { message: 'card number must be 13 to 19 digits' }) number!: string;
  @IsInt() @Min(1) @Max(12) expMonth!: number;
  @IsInt() @Min(2000) @Max(2100) expYear!: number;
  @Matches(/^\d{3,4}$/, { message: 'CVC must be 3 or 4 digits' }) cvc!: string;
}
export class CheckoutDto {
  @IsIn(['card', 'paypal']) method!: 'card' | 'paypal';
  @ValidateIf((dto: CheckoutDto) => dto.method === 'card') @IsDefined() @ValidateNested() @Type(() => CardDto) card?: CardDto;
  @ValidateIf((dto: CheckoutDto) => dto.method === 'paypal') @IsEmail() paypalEmail?: string;
}
export class RefundDto { @IsString() @IsNotEmpty() @MaxLength(300) reason!: string; }
