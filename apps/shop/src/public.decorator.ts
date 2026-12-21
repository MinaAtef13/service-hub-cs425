import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'shop:isPublic';

/** Marks a route that needs no bearer token (only /shop/public/*: health and stats). */
export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
