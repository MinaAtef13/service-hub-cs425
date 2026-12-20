import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'chat:isPublic';

/** Marks a route that needs no bearer token (only /chat/public/*: health and stats). */
export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
