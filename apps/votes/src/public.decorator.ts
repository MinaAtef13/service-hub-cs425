import { SetMetadata } from '@nestjs/common';

export const OPEN_ROUTE_KEY = 'votes:open';

/** Marks a route that needs no bearer token (only used under /votes/public/...). */
export const Public = () => SetMetadata(OPEN_ROUTE_KEY, true);
