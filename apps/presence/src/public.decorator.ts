import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'presence:isPublic';

/** Marks a route that needs no bearer token (only /presence/public/*). */
export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
