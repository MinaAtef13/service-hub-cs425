import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Marks a route as open (no bearer token), e.g. /tasks/public/* used by SSG/ISR pages. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
