import { CustomDecorator, SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Opts a controller or route out of authentication. */
export const Public = (): CustomDecorator => SetMetadata(IS_PUBLIC_KEY, true);
