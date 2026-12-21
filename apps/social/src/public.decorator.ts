import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'social:isPublic';

/** Marks a route that needs no bearer token (only /social/public/*: health and stats). */
export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
