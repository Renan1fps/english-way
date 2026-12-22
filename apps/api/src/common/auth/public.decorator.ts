import { applyDecorators, CustomDecorator, SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Opts a controller or route out of authentication. */
export const Public = (): CustomDecorator => SetMetadata(IS_PUBLIC_KEY, true);

export const READS_SESSION_KEY = 'readsSession';

/** Public, but a valid session still fills `@CurrentUser()`; anyone else is anonymous. */
export const PublicWithSession = () =>
  applyDecorators(Public(), SetMetadata(READS_SESSION_KEY, true));
