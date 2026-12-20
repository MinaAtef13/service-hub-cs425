import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_ROUTE = 'polls:isPublic';

/** Marks a route that needs no bearer token (only used under /polls/public/...). */
export const Public = () => SetMetadata(IS_PUBLIC_ROUTE, true);
